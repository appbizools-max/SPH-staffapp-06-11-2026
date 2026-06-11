import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert, Image, Keyboard, RefreshControl, TextInput, FlatList, Modal, Linking } from 'react-native';
import { Text, Surface, Button, FAB, Searchbar, Chip, Avatar, ActivityIndicator, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import DateTimePicker from '@react-native-community/datetimepicker';
import { db, auth } from '../../firebase';
import AppointmentCard from '../../components/AppointmentCard';
import { signOut } from 'firebase/auth';
import { collection, query, where, getDocs, onSnapshot, updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { User, Phone, Clipboard, Calendar, Search, RefreshCw, ChevronRight, MapPin, UserCheck, Clock, CheckCircle, Home, CalendarPlus, Fingerprint, Users, LogOut, X, ArrowUp, ArrowDown, MessageCircle, CalendarClock } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';

const WhatsAppIcon = ({ size = 17, color = '#25d366' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M12.031 2C6.49 2 2 6.49 2 12.03c0 1.768.46 3.491 1.335 5.015L2 22l5.13-1.348a9.98 9.98 0 0 0 4.901 1.28c5.54 0 10.03-4.49 10.03-10.03C22.062 6.49 17.571 2 12.031 2zm6.182 14.18c-.272.766-1.356 1.394-1.922 1.49-.49.082-.99.04-2.884-.716-2.42-.968-3.958-3.414-4.08-3.576-.118-.162-.962-1.282-.962-2.444 0-1.162.612-1.73.83-1.964.218-.236.478-.294.636-.294.158 0 .316.002.454.008.146.006.342-.056.536.41.2.48.682 1.662.742 1.782.06.12.1.258.02.418-.08.16-.178.272-.294.408-.118.136-.248.304-.354.408-.12.118-.244.246-.104.484.14.238.622 1.026 1.334 1.66.92.818 1.694 1.07 1.932 1.19.238.12.378.102.518-.058.14-.16.6-1.012.76-1.356.16-.344.318-.288.536-.208.218.08 1.382.652 1.62.77.238.118.396.176.456.276.06.1.06.58-.212 1.346z" />
  </Svg>
);
const COLORS = {
  primary: '#a8ce3a',      // SPH Lime Green
  secondary: '#258ec8',    // SPH Soft Blue
  success: '#10b981',      // SPH Success Green
  warning: '#f59e0b',      // Pending/Waiting Amber
  text: '#0f172a',         // Deep slate dark text
  muted: '#64748b',        // Muted grey text
  background: '#f8fafc',   // Off-white slate background
  white: '#ffffff',
  border: '#e2e8f0',       // Border line grey
};


const getAppointmentTimestamp = (dateStr, timeStr) => {
  if (!dateStr) return 0;

  let day = 1, month = 0, year = 1970;
  if (typeof dateStr === 'string' && dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      day = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10) - 1;
      year = parseInt(parts[2], 10);
    }
  } else if (typeof dateStr === 'string' && dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        day = parseInt(parts[2], 10);
      } else {
        day = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        year = parseInt(parts[2], 10);
      }
    }
  } else {
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        return d.getTime();
      }
    } catch (e) { }
  }

  let hours = 0;
  let minutes = 0;
  if (typeof timeStr === 'string') {
    const cleanTime = timeStr.trim().toUpperCase();
    const isPM = cleanTime.includes('PM');
    const timeParts = cleanTime.replace(/[APM]/g, '').trim().split(':');
    if (timeParts.length >= 2) {
      let h = parseInt(timeParts[0], 10);
      const m = parseInt(timeParts[1], 10);
      if (isPM && h < 12) h += 12;
      if (!isPM && h === 12) h = 0;
      hours = h;
      minutes = m;
    }
  }

  return new Date(year, month, day, hours, minutes).getTime();
};

const isTodayOrFuture = (dateStr) => {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let day = 1, month = 0, year = 1970;
  if (typeof dateStr === 'string' && dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      day = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10) - 1;
      year = parseInt(parts[2], 10);
    }
  } else if (typeof dateStr === 'string' && dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        day = parseInt(parts[2], 10);
      } else {
        day = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        year = parseInt(parts[2], 10);
      }
    }
  } else {
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        d.setHours(0, 0, 0, 0);
        return d.getTime() >= today.getTime();
      }
    } catch (e) { }
  }

  const apptDate = new Date(year, month, day);
  apptDate.setHours(0, 0, 0, 0);
  return apptDate.getTime() >= today.getTime();
};

const getCanonicalDoctorName = (name) => {
  if (!name) return '';
  const normalized = name.toLowerCase().replace(/\s+/g, ' ').trim();
  if (normalized.includes('prashan') || normalized.includes('vaidya') || normalized.includes('vidya')) {
    return 'Dr. Prashanth K Vaidya';
  }
  if (normalized.includes('ramakrishna') || normalized.includes('rama krishna')) {
    return 'Dr. Rama Krishna';
  }
  if (normalized.includes('jobed') || normalized.includes('jobead') || normalized.includes('jubeid') || normalized.includes('parveej') || normalized.includes('parveez')) {
    return 'Dr. Jobedah Parveej';
  }
  if (normalized.includes('vamshi') || normalized.includes('vamsi')) {
    return 'Dr. Vamshitha';
  }
  if (normalized.includes('salmon')) {
    return 'Dr. Salmon Doc';
  }
  return name.replace(/^dr\.?\s*/i, 'Dr. ').replace(/\s+/g, ' ').trim();
};

const getCanonicalBranchName = (name) => {
  if (!name) return '';
  const normalized = name.toLowerCase().replace(/\s+/g, ' ').trim();
  if (normalized.includes('kphb')) return 'KPHB Branch';
  if (normalized.includes('madhapur')) return 'Madhapur Branch';
  if (normalized.includes('chandnagar') || normalized.includes('chandanagar') || normalized.includes('chanda nagar')) return 'Chandanagar Branch';
  if (normalized.includes('kukatpally')) return 'Kukatpally Branch';
  return name.replace(/\b[a-z]/g, (char) => char.toUpperCase()).replace(/\s+/g, ' ').trim();
};

const isTodayOrYesterday = (dateStr) => {
  if (!dateStr) return false;
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const parseDateComponents = (dStr) => {
    let d = null;
    if (typeof dStr === 'string' && dStr.includes('/')) {
      const parts = dStr.split('/');
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        } else {
          d = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
        }
      }
    } else if (typeof dStr === 'string' && dStr.includes('-')) {
      const parts = dStr.split('-');
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        } else {
          d = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
        }
      }
    } else {
      try { d = new Date(dStr); } catch (e) { }
    }
    return d;
  };

  const d = parseDateComponents(dateStr);
  if (d && !isNaN(d.getTime())) {
    d.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    yesterday.setHours(0, 0, 0, 0);
    return d.getTime() === today.getTime() || d.getTime() === yesterday.getTime();
  }
  return false;
};

const isMatchingSelectedDate = (dateStr, selDate) => {
  if (!dateStr || !selDate) return false;

  let d = null;
  if (typeof dateStr === 'string' && dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      } else {
        d = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      }
    }
  } else if (typeof dateStr === 'string' && dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      } else {
        d = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      }
    }
  } else {
    try { d = new Date(dateStr); } catch (e) { }
  }

  if (d && !isNaN(d.getTime())) {
    d.setHours(0, 0, 0, 0);
    const s = new Date(selDate);
    s.setHours(0, 0, 0, 0);
    return d.getTime() === s.getTime();
  }
  return false;
};

const CANONICAL_DOCTORS = [
  'Dr. Prashanth K Vaidya',
  'Dr. Rama Krishna',
  'Dr. Jobedah Parveej',
  'Dr. Vamshitha',
  'Dr. Salmon Doc'
];

const CANONICAL_BRANCHES = [
  'KPHB Branch',
  'Madhapur Branch',
  'Chandanagar Branch',
  'Kukatpally Branch',
  'Dilshuknagar Branch',
  'Nallagandla Branch'
];

const ReceptionPanel = ({ navigation, setActiveTab, activeTab, mode = 'all' }) => {
  const { userData } = useAuth();
  const [internalMode, setInternalMode] = useState(mode);
  const [activePackageMobiles, setActivePackageMobiles] = useState(new Set());
  const [selectedDate, setSelectedDate] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [branchModalVisible, setBranchModalVisible] = useState(false);
  const [doctorModalVisible, setDoctorModalVisible] = useState(false);
  const [selectedBranchFilter, setSelectedBranchFilter] = useState('all');
  const [selectedDoctorFilter, setSelectedDoctorFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('upcoming');

  useEffect(() => {
    if (userData?.role === 'receptionist' && userData?.branchId) {
      setSelectedBranchFilter(getCanonicalBranchName(userData.branchId));
    }
  }, [userData]);

  // Reschedule state
  const [rescheduleModalVisible, setRescheduleModalVisible] = useState(false);
  const [rescheduleItem, setRescheduleItem] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(new Date());
  const [showRescheduleDatePicker, setShowRescheduleDatePicker] = useState(false);
  const [rescheduleBranch, setRescheduleBranch] = useState('');
  const [rescheduleDoctor, setRescheduleDoctor] = useState('');

  const [loading, setLoading] = useState(false);
  // Real-time lists for local instant search matching
  const [allPatients, setAllPatients] = useState([]);
  const [filteredPatients, setFilteredPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchApplied, setIsSearchApplied] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  // Dynamic status counters
  const [stats, setStats] = useState({
    total: 0,
    waiting: 0,
    completed: 0
  });
  const [refreshing, setRefreshing] = useState(false);

  const uniqueBranches = React.useMemo(() => {
    const branches = new Set(CANONICAL_BRANCHES);
    allPatients.forEach(p => {
      const b = p.branchName || p.branchId;
      if (b) {
        branches.add(getCanonicalBranchName(b));
      }
    });
    return Array.from(branches).sort();
  }, [allPatients]);

  const uniqueDoctors = React.useMemo(() => {
    const doctors = new Set(CANONICAL_DOCTORS);
    allPatients.forEach(p => {
      if (p.doctor) {
        doctors.add(getCanonicalDoctorName(p.doctor));
      }
    });
    return Array.from(doctors).sort();
  }, [allPatients]);

  useEffect(() => {
    const q = query(collection(db, 'package_members'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const mobiles = new Set();
      const today = new Date().toISOString().split('T')[0];
      snapshot.forEach(doc => {
        const data = doc.data();
        if (today >= data.startDate && today <= data.endDate) {
          mobiles.add(data.patientMobile);
        }
      });
      setActivePackageMobiles(mobiles);
    }, (error) => {
      console.error("Error listening to package members in reception panel: ", error);
    });

    return () => unsubscribe();
  }, []);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchAllPatients(true);
    } catch (e) {
      console.error("Refresh error:", e);
    } finally {
      setRefreshing(false);
    }
  }, [userData]);

  // Monitor virtual keyboard
  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.error("Logout error:", e);
    }
  };

  const openRescheduleModal = (item) => {
    setRescheduleItem(item);
    setRescheduleBranch(getCanonicalBranchName(item.branchName || item.branchId) || CANONICAL_BRANCHES[0]);
    setRescheduleDoctor(getCanonicalDoctorName(item.doctor) || CANONICAL_DOCTORS[0]);

    let defaultDate = new Date();
    if (item.appointmentDate) {
      const parts = item.appointmentDate.split('/');
      if (parts.length === 3) {
        defaultDate = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      } else {
        const dParts = item.appointmentDate.split('-');
        if (dParts.length === 3) {
          if (dParts[0].length === 4) {
            defaultDate = new Date(parseInt(dParts[0], 10), parseInt(dParts[1], 10) - 1, parseInt(dParts[2], 10));
          } else {
            defaultDate = new Date(parseInt(dParts[2], 10), parseInt(dParts[1], 10) - 1, parseInt(dParts[0], 10));
          }
        }
      }
    }
    setRescheduleDate(defaultDate);
    setRescheduleModalVisible(true);
  };

  const handleRescheduleSubmit = async () => {
    if (!rescheduleItem) return;
    try {
      const day = String(rescheduleDate.getDate()).padStart(2, '0');
      const month = String(rescheduleDate.getMonth() + 1).padStart(2, '0');
      const year = rescheduleDate.getFullYear();
      const dateSlash = `${day}/${month}/${year}`;
      const dateDash = `${year}-${month}-${day}`;

      const collName = rescheduleItem._type === 'online' ? 'appointments' : 'patients';
      const docRef = doc(db, collName, rescheduleItem.id);

      const updateData = {
        branchId: rescheduleBranch,
        branchName: rescheduleBranch,
        doctor: rescheduleDoctor,
        isRescheduled: true,
        lastRescheduledAt: serverTimestamp()
      };

      if (rescheduleItem._type === 'online') {
        updateData.dateString = dateDash;
        updateData.doctorName = rescheduleDoctor.replace(/^Dr\.\s*/i, '');
      } else {
        updateData.appointmentDate = dateSlash;
      }

      await updateDoc(docRef, updateData);
      setRescheduleModalVisible(false);
      Alert.alert("Success", "Appointment rescheduled successfully!");
      fetchAllPatients();
    } catch (error) {
      console.error("Reschedule error:", error);
      Alert.alert("Error", "Failed to reschedule appointment.");
    }
  };

  const handleMoveQueue = async (item, direction) => {
    const activePatients = allPatients.filter(p => {
      const s = (p.status || '').toLowerCase();
      return getCanonicalDoctorName(p.doctor) === getCanonicalDoctorName(item.doctor) &&
      getCanonicalBranchName(p.branchName || p.branchId) === getCanonicalBranchName(item.branchName || item.branchId) &&
      (s === 'waiting' || s === 'pending' || s === 'confirmed' || s === 'booked');
    });
    activePatients.sort((a, b) => {
      const qA = typeof a.queueOrder === 'number' ? a.queueOrder : Infinity;
      const qB = typeof b.queueOrder === 'number' ? b.queueOrder : Infinity;
      if (qA !== qB) return qA - qB;

      const timeA = getAppointmentTimestamp(a.appointmentDate, a.appointmentTime);
      const timeB = getAppointmentTimestamp(b.appointmentDate, b.appointmentTime);
      if (timeA !== timeB) {
        return timeA - timeB;
      }
      const createA = (a.createdAt && typeof a.createdAt.toDate === 'function') ? a.createdAt.toDate() : (a.createdAt ? new Date(a.createdAt) : 0);
      const createB = (b.createdAt && typeof b.createdAt.toDate === 'function') ? b.createdAt.toDate() : (b.createdAt ? new Date(b.createdAt) : 0);
      return createA - createB;
    });

    const currentIndex = activePatients.findIndex(p => p.id === item.id);
    if (currentIndex === -1) return;

    let targetIndex = currentIndex;
    if (direction === 'up') {
      targetIndex = currentIndex - 1;
    } else if (direction === 'down') {
      targetIndex = currentIndex + 1;
    }

    if (targetIndex < 0 || targetIndex >= activePatients.length) return;

    try {
      // Re-assign queueOrder integers sequentially for all active patients in this doctor/branch queue, swapping target ones.
      const batchUpdates = activePatients.map((p, idx) => {
        let targetOrder = idx;
        if (idx === currentIndex) {
          targetOrder = targetIndex;
        } else if (idx === targetIndex) {
          targetOrder = currentIndex;
        }
        const ref = doc(db, p._type === 'online' ? 'appointments' : 'patients', p.id);
        return updateDoc(ref, { queueOrder: targetOrder });
      });

      await Promise.all(batchUpdates);
      fetchAllPatients();
    } catch (e) {
      console.error("Error moving queue item: ", e);
    }
  };

  const getQueueNumberMobile = (item) => {
    const sItem = (item.status || '').toLowerCase();
    const isWaiting = sItem === 'waiting' || sItem === 'pending' || sItem === 'confirmed' || sItem === 'booked';
    if (!isWaiting) return '';

    const activePatients = allPatients.filter(p => {
      const sP = (p.status || '').toLowerCase();
      return getCanonicalDoctorName(p.doctor) === getCanonicalDoctorName(item.doctor) &&
      getCanonicalBranchName(p.branchName || p.branchId) === getCanonicalBranchName(item.branchName || item.branchId) &&
      (sP === 'waiting' || sP === 'pending' || sP === 'confirmed' || sP === 'booked');
    });

    activePatients.sort((a, b) => {
      const qA = typeof a.queueOrder === 'number' ? a.queueOrder : Infinity;
      const qB = typeof b.queueOrder === 'number' ? b.queueOrder : Infinity;
      if (qA !== qB) return qA - qB;

      const timeA = getAppointmentTimestamp(a.appointmentDate, a.appointmentTime);
      const timeB = getAppointmentTimestamp(b.appointmentDate, b.appointmentTime);
      if (timeA !== timeB) {
        return timeA - timeB;
      }
      const createA = (a.createdAt && typeof a.createdAt.toDate === 'function') ? a.createdAt.toDate() : (a.createdAt ? new Date(a.createdAt) : 0);
      const createB = (b.createdAt && typeof b.createdAt.toDate === 'function') ? b.createdAt.toDate() : (b.createdAt ? new Date(b.createdAt) : 0);
      return createA - createB;
    });

    const index = activePatients.findIndex(p => p.id === item.id);
    return index !== -1 ? `Q${index + 1}` : '';
  };

  const handleWhatsAppContact = (phone, name) => {
    if (!phone || phone === 'N/A') {
      Alert.alert("Error", "No phone number available.");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const message = `Hello ${name}, this is from SPH Clinic regarding your appointment.`;
    const url = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert("Error", "Make sure WhatsApp is installed on your device.");
    });
  };

  // Fetch patient bookings (Consolidated walk-in & online appointments across all branches)
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const fetchAllPatients = (forceLoading = false) => {
    setRefreshTrigger(prev => prev + 1);
  };

  useEffect(() => {
    if (!userData) {
      return;
    }

    setLoading(true);

    const getQueryDates = () => {
      const today = new Date();
      const yesterday = new Date();
      yesterday.setDate(today.getDate() - 1);

      const formatDateSlash = (d) => {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}/${month}/${year}`; // DD/MM/YYYY
      };

      const formatDateDash = (d) => {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${year}-${month}-${day}`; // YYYY-MM-DD
      };

      if (selectedDate) {
        return {
          slash: [formatDateSlash(selectedDate)],
          dash: [formatDateDash(selectedDate)]
        };
      } else {
        return {
          slash: [formatDateSlash(today), formatDateSlash(yesterday)],
          dash: [formatDateDash(today), formatDateDash(yesterday)]
        };
      }
    };

    let walkins = [];
    let onlineBookings = [];

    const processAndMerge = () => {
      let combined = [...walkins, ...onlineBookings];

      // Filter by receptionist branch if restricted
      const isReceptionist = userData?.role === 'receptionist';
      if (isReceptionist && userData?.branchId) {
        const userBranch = getCanonicalBranchName(userData.branchId);
        combined = combined.filter(p => {
          const pBranch = getCanonicalBranchName(p.branchName || p.branchId);
          return pBranch === userBranch;
        });
      }

      // Sort in-memory date-wise: earliest scheduled date & time first
      const sortedData = combined.sort((a, b) => {
        const qA = typeof a.queueOrder === 'number' ? a.queueOrder : Infinity;
        const qB = typeof b.queueOrder === 'number' ? b.queueOrder : Infinity;
        if (qA !== qB) return qA - qB;

        const timeA = getAppointmentTimestamp(a.appointmentDate, a.appointmentTime);
        const timeB = getAppointmentTimestamp(b.appointmentDate, b.appointmentTime);
        if (timeA !== timeB) {
          return timeA - timeB;
        }
        const createA = (a.createdAt && typeof a.createdAt.toDate === 'function') ? a.createdAt.toDate() : (a.createdAt ? new Date(a.createdAt) : 0);
        const createB = (b.createdAt && typeof b.createdAt.toDate === 'function') ? b.createdAt.toDate() : (b.createdAt ? new Date(b.createdAt) : 0);
        return createA - createB;
      });

      const targetPatients = sortedData.filter(patient => {
        if (internalMode === 'rescheduled') {
          return patient.isRescheduled === true;
        } else {
          // Date selection filtering (double-check in memory)
          if (selectedDate) {
            return isMatchingSelectedDate(patient.appointmentDate, selectedDate);
          } else {
            return isTodayOrYesterday(patient.appointmentDate);
          }
        }
      });

      if (internalMode === 'rescheduled') {
        targetPatients.sort((a, b) => {
          const timeA = getAppointmentTimestamp(a.appointmentDate, a.appointmentTime);
          const timeB = getAppointmentTimestamp(b.appointmentDate, b.appointmentTime);
          return timeA - timeB;
        });
      }

      setAllPatients(targetPatients);
      setLoading(false);
    };

    // Construct Server-Side Query Filters
    const { slash: slashDates, dash: dashDates } = getQueryDates();
    let qPatients;
    let qAllAppts;

    if (internalMode === 'rescheduled') {
      qPatients = query(
        collection(db, 'patients'),
        where('isRescheduled', '==', true)
      );
      qAllAppts = query(
        collection(db, 'appointments'),
        where('isRescheduled', '==', true)
      );
    } else {
      qPatients = query(
        collection(db, 'patients'),
        where('appointmentDate', 'in', slashDates)
      );
      qAllAppts = query(
        collection(db, 'appointments'),
        where('dateString', 'in', dashDates)
      );
    }

    // 1. Listen to walk-ins from 'patients'
    const unsubPatients = onSnapshot(qPatients, (snapshot) => {
      walkins = snapshot.docs.map(doc => ({ id: doc.id, _type: 'walkin', ...doc.data() }));
      processAndMerge();
    }, (error) => {
      console.error("Error listening to patients: ", error);
      setLoading(false);
    });

    // 2. Listen to online appointments from 'appointments'
    const unsubAppts = onSnapshot(qAllAppts, (snapshot) => {
      onlineBookings = [];
      snapshot.forEach(doc => {
        const appt = doc.data();
        let formattedDate = appt.dateString || appt.date || 'No Date';
        if (typeof formattedDate === 'string' && formattedDate.includes('T')) {
          formattedDate = formattedDate.split('T')[0];
        }
        if (typeof formattedDate === 'string' && formattedDate.includes('-')) {
          const parts = formattedDate.split('-');
          if (parts.length === 3) {
            if (parts[0].length === 4) {
              formattedDate = `${parts[2]}/${parts[1]}/${parts[0]}`; // YYYY-MM-DD -> DD/MM/YYYY
            }
          }
        }

        onlineBookings.push({
          id: doc.id,
          _type: 'online',
          fullName: appt.patientName || appt.fullName || 'Online Patient',
          regId: 'ONLINE',
          phone: appt.phone || appt.patientPhone || 'N/A',
          email: appt.email || '',
          appointmentDate: formattedDate,
          appointmentTime: appt.timeSlot || 'N/A',
          doctor: appt.doctorName ? (appt.doctorName.startsWith('Dr.') ? appt.doctorName : `Dr. ${appt.doctorName}`) : 'General Doctor',
          status: appt.status === 'pending' ? 'waiting' : (appt.status || 'waiting'),
          createdAt: appt.createdAt || appt.bookedAt || null,
          ...appt
        });
      });
      processAndMerge();
    }, (error) => {
      console.error("Error listening to appointments: ", error);
      setLoading(false);
    });

    return () => {
      unsubPatients();
      unsubAppts();
    };
  }, [userData, internalMode, refreshTrigger, selectedDate]);

  // Reactive effect to filter allPatients locally based on branch, doctor, status, and search text
  useEffect(() => {
    if (isSearchApplied) {
      return;
    }

    let result = [...allPatients];

    // Apply branch filter
    if (selectedBranchFilter !== 'all') {
      result = result.filter(patient => {
        const pBranch = getCanonicalBranchName(patient.branchName || patient.branchId);
        return pBranch === selectedBranchFilter;
      });
    }

    // Apply doctor filter
    if (selectedDoctorFilter !== 'all') {
      result = result.filter(patient => {
        const pDoctor = getCanonicalDoctorName(patient.doctor);
        return pDoctor === selectedDoctorFilter;
      });
    }

    // Apply local search query matching name, phone, doctor, or branch
    if (searchQuery.trim()) {
      const qLower = searchQuery.toLowerCase().trim();
      result = result.filter(patient => {
        const nameMatch = patient.fullName?.toLowerCase().includes(qLower);
        const phoneMatch = patient.phone?.toLowerCase().includes(qLower);
        const regIdMatch = patient.regId?.toLowerCase().includes(qLower);
        const doctorMatch = patient.doctor?.toLowerCase().includes(qLower);
        const branchMatch = (patient.branchName || patient.branchId)?.toLowerCase().includes(qLower);
        return nameMatch || phoneMatch || regIdMatch || doctorMatch || branchMatch;
      });
    }

    // Calculate stats before applying status filter
    const upcomingCount = result.filter(p => {
      const s = (p.status || '').toLowerCase();
      return ['booked', 'waiting', 'in-consultation', 'pending', 'confirmed'].includes(s);
    }).length;
    const awaitingPaymentCount = result.filter(p => {
      const s = (p.status || '').toLowerCase();
      return s === 'completed';
    }).length;
    const completedCount = result.filter(p => {
      const s = (p.status || '').toLowerCase();
      return s === 'done';
    }).length;

    setStats({
      upcoming: upcomingCount,
      awaitingPayment: awaitingPaymentCount,
      completed: completedCount
    });

    // Apply status filter
    result = result.filter(patient => {
      const s = (patient.status || '').toLowerCase();
      if (selectedStatusFilter === 'upcoming') return ['booked', 'waiting', 'in-consultation', 'pending', 'confirmed'].includes(s);
      if (selectedStatusFilter === 'awaiting-payment') return s === 'completed';
      if (selectedStatusFilter === 'completed') return s === 'done';
      return true;
    });

    setFilteredPatients(result);

  }, [allPatients, selectedBranchFilter, selectedDoctorFilter, searchQuery, isSearchApplied, selectedStatusFilter]);

  // Real-time search filter tracking text updates
  const handleLiveSearch = (text) => {
    setSearchQuery(text);
    if (!text.trim()) {
      setIsSearchApplied(false);
    }
  };

  // Global historical deep search on Firebase matching phone numbers or names
  const handleSearchClick = async () => {
    if (!searchQuery.trim()) {
      setIsSearchApplied(false);
      return;
    }

    setLoading(true);
    try {
      const q = query(collection(db, 'patients'));
      const snap = await getDocs(q);
      const data = [];
      snap.forEach(doc => {
        data.push({ id: doc.id, ...doc.data() });
      });

      // Sort search results from recent to old
      const sortedData = data.sort((a, b) => {
        const timeA = (a.createdAt && typeof a.createdAt.toDate === 'function') ? a.createdAt.toDate() : (a.createdAt ? new Date(a.createdAt) : 0);
        const timeB = (b.createdAt && typeof b.createdAt.toDate === 'function') ? b.createdAt.toDate() : (b.createdAt ? new Date(b.createdAt) : 0);
        return timeB - timeA;
      });

      const queryLower = searchQuery.toLowerCase().trim();
      const filtered = sortedData.filter(patient => {
        const nameMatch = patient.fullName?.toLowerCase().includes(queryLower);
        const phoneMatch = patient.phone?.toLowerCase().includes(queryLower);
        const regIdMatch = patient.regId?.toLowerCase().includes(queryLower);
        const doctorMatch = patient.doctor?.toLowerCase().includes(queryLower);
        const branchMatch = (patient.branchName || patient.branchId)?.toLowerCase().includes(queryLower);
        return nameMatch || phoneMatch || regIdMatch || doctorMatch || branchMatch;
      });

      setFilteredPatients(filtered);

      // Update stats based on search results
      const upcomingCount = filtered.filter(p => {
        const s = (p.status || '').toLowerCase();
        return ['booked', 'waiting', 'in-consultation', 'pending', 'confirmed'].includes(s);
      }).length;
      const awaitingPaymentCount = filtered.filter(p => {
        const s = (p.status || '').toLowerCase();
        return s === 'completed';
      }).length;
      const completedCount = filtered.filter(p => {
        const s = (p.status || '').toLowerCase();
        return s === 'done';
      }).length;

      setStats({
        upcoming: upcomingCount,
        awaitingPayment: awaitingPaymentCount,
        completed: completedCount
      });

      setIsSearchApplied(true); // Search filter successfully loaded and applied globally!
    } catch (e) {
      console.error("Firebase global deep search error:", e);
    } finally {
      setLoading(false);
    }
  };

  // Reset search filter and load default
  const handleClearFilter = () => {
    setSearchQuery('');
    setIsSearchApplied(false);
  };

  // Modern Clinical Status Chip Color picker
  const getStatusStyle = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return { bg: '#fffbeb', border: '#fde68a', text: '#d97706', label: 'Awaiting Pay' };
      case 'done':
        return { bg: '#eff6ff', border: '#bfdbfe', text: '#2563eb', label: 'Done' };
      case 'in-consultation':
      case 'consulting':
        return { bg: '#fef3c7', border: '#fde68a', text: '#d97706', label: 'Consulting' };
      case 'confirmed':
      case 'booked':
        return { bg: '#ecfdf5', border: '#a7f3d0', text: '#059669', label: 'Confirmed' };
      case 'pending':
        return { bg: '#fffbeb', border: '#fef3c7', text: '#d97706', label: 'Pending' };
      case 'waiting':
      default:
        return { bg: '#f8fafc', border: '#e2e8f0', text: '#64748b', label: 'Waiting' };
    }
  };

  const PatientCard = ({ patient, queueNumber }) => {
    const statusInfo = getStatusStyle(patient.status);

    // Generate initials for avatar
    const initials = patient.fullName
      ? patient.fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
      : 'P';

    const sPat = (patient.status || '').toLowerCase();
    const isWaiting = sPat === 'waiting' || sPat === 'pending' || sPat === 'confirmed' || sPat === 'booked';

    return (
      <Surface style={styles.patientCard}>
        <View style={styles.cardHeader}>
          {/* Circular patient avatar */}
          <Avatar.Text
            size={44}
            label={initials}
            style={{ backgroundColor: COLORS.secondary + '15' }}
            labelStyle={{ color: COLORS.secondary, fontWeight: '800', fontSize: 13 }}
          />

          <View style={{ flex: 1, marginLeft: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              {queueNumber ? (
                <View style={{
                  backgroundColor: COLORS.secondary + '15',
                  borderColor: COLORS.secondary + '40',
                  borderWidth: 1,
                  borderRadius: 6,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                }}>
                  <Text style={{
                    color: COLORS.secondary,
                    fontSize: 10,
                    fontWeight: '800',
                  }}>{queueNumber}</Text>
                </View>
              ) : isWaiting ? (
                <View style={{ backgroundColor: '#fee2e2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: '800' }}>Q?</Text>
                </View>
              ) : null}
              <Text style={styles.patientName}>{patient.fullName}</Text>
              {patient._type === 'online' ? (
                <View style={styles.onlineBadge}>
                  <Text style={styles.onlineBadgeText}>ONLINE</Text>
                </View>
              ) : (
                patient.regId ? (
                  <Text style={styles.patientRegId}> ({patient.regId})</Text>
                ) : null
              )}
              {activePackageMobiles.has(patient.phone) && (
                <View style={{
                  backgroundColor: '#ecfdf5',
                  borderColor: '#a7f3d0',
                  borderWidth: 1,
                  borderRadius: 6,
                  paddingHorizontal: 4,
                  paddingVertical: 1,
                }}>
                  <Text style={{
                    color: '#059669',
                    fontSize: 7,
                    fontWeight: '800',
                    letterSpacing: 0.3
                  }}>PKG</Text>
                </View>
              )}
            </View>

            <View style={styles.infoRow}>
              <Phone size={11} color={COLORS.muted} style={{ marginRight: 4 }} />
              <Text style={styles.patientInfoText}>{patient.phone}</Text>
              {patient.email ? (
                <>
                  <Text style={styles.patientInfoDot}> • </Text>
                  <Text style={styles.patientInfoText} numberOfLines={1}>{patient.email}</Text>
                </>
              ) : null}
            </View>
          </View>

          <TouchableOpacity
            style={styles.viewDetailsArrow}
            onPress={() => navigation.navigate('PatientProfile', { patientId: patient.id })}
          >
            <ChevronRight size={18} color={COLORS.muted} />
          </TouchableOpacity>
        </View>

        {/* Footer Details Tag Chips Row */}
        <View style={styles.cardFooter}>
          <View style={styles.metaChipRow}>
            <View style={styles.tagChipStyle}>
              <Calendar size={12} color={COLORS.muted} style={{ marginRight: 4 }} />
              <Text style={styles.tagChipText} numberOfLines={1}>{patient.appointmentDate || 'No Date'}</Text>
            </View>
            <View style={styles.tagChipStyle}>
              <MapPin size={12} color={COLORS.muted} style={{ marginRight: 4 }} />
              <Text style={styles.tagChipText} numberOfLines={1}>{getCanonicalBranchName(patient.branchName || patient.branchId) || 'N/A'}</Text>
            </View>
            <View style={styles.tagChipStyle}>
              <UserCheck size={12} color={COLORS.muted} style={{ marginRight: 4 }} />
              <Text style={styles.tagChipText} numberOfLines={1}>{getCanonicalDoctorName(patient.doctor) || 'General Doctor'}</Text>
            </View>
          </View>

          {/* Dynamic Status Badge matching mockup details */}
          <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg, borderColor: statusInfo.border }]}>
            <Text style={[styles.statusBadgeText, { color: statusInfo.text }]}>{statusInfo.label}</Text>
          </View>
        </View>

        {/* Action Buttons Row */}
        <View style={styles.cardActionRow}>
          {/* WhatsApp icon button */}
          <TouchableOpacity
            style={styles.iconCircleGreen}
            onPress={() => handleWhatsAppContact(patient.phone, patient.fullName)}
          >
            <WhatsAppIcon size={17} color="#25d366" />
          </TouchableOpacity>
          {/* Reschedule icon button */}
          <TouchableOpacity
            style={styles.iconCircleBlue}
            onPress={() => openRescheduleModal(patient)}
          >
            <CalendarClock size={17} color={COLORS.secondary} />
          </TouchableOpacity>
          {isWaiting && (
            <View style={styles.queueControls}>
              <TouchableOpacity
                style={{ padding: 6, backgroundColor: 'rgba(37, 142, 200, 0.1)', borderRadius: 8, marginRight: 6 }}
                onPress={() => handleMoveQueue(patient, 'up')}
              >
                <ArrowUp size={18} color="#258ec8" />
              </TouchableOpacity>
              <TouchableOpacity
                style={{ padding: 6, backgroundColor: 'rgba(37, 142, 200, 0.1)', borderRadius: 8 }}
                onPress={() => handleMoveQueue(patient, 'down')}
              >
                <ArrowDown size={18} color="#258ec8" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Surface>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {loading && filteredPatients.length === 0 ? (
        <ActivityIndicator color={COLORS.secondary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filteredPatients}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: 16 }}>
              {item._type === 'online' ? (
                <AppointmentCard
                  appointment={item}
                  queueNumber={getQueueNumberMobile(item)}
                  onRefresh={fetchAllPatients}
                  onReschedule={openRescheduleModal}
                  onMoveQueue={handleMoveQueue}
                  onWhatsApp={handleWhatsAppContact}
                />
              ) : (
                <PatientCard patient={item} queueNumber={getQueueNumberMobile(item)} />
              )}
            </View>
          )}
          contentContainerStyle={styles.contentScroll}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={true}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.secondary]}
              tintColor={COLORS.secondary}
            />
          }
          ListHeaderComponent={
            <View>
              {/* HEADER W/ QUICK REFRESH ACTION & CALENDAR SELECTION */}
              <View style={styles.header}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.headerTitle}>Patient Queue</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3, flexWrap: 'wrap' }}>
                    <MapPin size={11} color={COLORS.primary} style={{ marginRight: 4 }} />
                    <Text style={styles.headerSubtitle}>
                      {selectedBranchFilter === 'all' ? 'All Branches' : selectedBranchFilter}
                    </Text>
                    <Text style={{ fontSize: 11, color: COLORS.muted }}> • </Text>
                    <Calendar size={11} color={COLORS.secondary} style={{ marginRight: 4, marginLeft: 2 }} />
                    <Text style={styles.headerSubtitle}>
                      {selectedDate ? selectedDate.toLocaleDateString('en-GB') : 'Today & Yesterday'}
                    </Text>
                    {selectedDate && (
                      <TouchableOpacity onPress={() => setSelectedDate(null)} style={{ marginLeft: 6, padding: 2 }}>
                        <X size={12} color="#ef4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    style={[
                      styles.refreshBtnCircle,
                      selectedDate && { backgroundColor: COLORS.secondary + '20' }
                    ]}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <Calendar size={15} color={selectedDate ? COLORS.secondary : COLORS.muted} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.refreshBtnCircle} onPress={fetchAllPatients}>
                    <RefreshCw size={15} color={COLORS.secondary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.profileBtnCircle}>
                    <User size={16} color="white" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* STATS COUNT MINI BAR CARD */}
              <View style={styles.statsBar}>
                <TouchableOpacity 
                  onPress={() => setSelectedStatusFilter('upcoming')}
                  style={[styles.statBoxContainer, selectedStatusFilter === 'upcoming' ? { borderLeftColor: COLORS.secondary, borderLeftWidth: 3, backgroundColor: COLORS.secondary + '10' } : { borderLeftColor: COLORS.border, borderLeftWidth: 1 }]}
                >
                  <Text style={[styles.statBoxVal, selectedStatusFilter === 'upcoming' ? { color: COLORS.secondary } : { color: COLORS.text }]}>{stats.upcoming}</Text>
                  <Text style={[styles.statBoxLabel, selectedStatusFilter === 'upcoming' && { color: COLORS.secondary, fontWeight: '700' }]}>Upcoming</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => setSelectedStatusFilter('awaiting-payment')}
                  style={[styles.statBoxContainer, selectedStatusFilter === 'awaiting-payment' ? { borderLeftColor: COLORS.warning, borderLeftWidth: 3, backgroundColor: COLORS.warning + '10' } : { borderLeftColor: COLORS.border, borderLeftWidth: 1 }]}
                >
                  <Text style={[styles.statBoxVal, selectedStatusFilter === 'awaiting-payment' ? { color: COLORS.warning } : { color: COLORS.text }]}>{stats.awaitingPayment}</Text>
                  <Text style={[styles.statBoxLabel, selectedStatusFilter === 'awaiting-payment' && { color: COLORS.warning, fontWeight: '700' }]}>Awaiting Pay</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => setSelectedStatusFilter('completed')}
                  style={[styles.statBoxContainer, selectedStatusFilter === 'completed' ? { borderLeftColor: COLORS.success, borderLeftWidth: 3, backgroundColor: COLORS.success + '10' } : { borderLeftColor: COLORS.border, borderLeftWidth: 1 }]}
                >
                  <Text style={[styles.statBoxVal, selectedStatusFilter === 'completed' ? { color: COLORS.success } : { color: COLORS.text }]}>{stats.completed}</Text>
                  <Text style={[styles.statBoxLabel, selectedStatusFilter === 'completed' && { color: COLORS.success, fontWeight: '700' }]}>Completed</Text>
                </TouchableOpacity>
              </View>

              {/* HORIZONTAL FILTERS SCROLL VIEW */}
              <View style={styles.filterChipsRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
                  <Chip
                    selected={selectedBranchFilter !== 'all'}
                    onPress={() => {
                      if (userData?.role !== 'receptionist') {
                        setBranchModalVisible(true);
                      }
                    }}
                    style={[styles.filterChip, selectedBranchFilter !== 'all' && styles.filterChipActive]}
                    textStyle={[styles.filterChipText, selectedBranchFilter !== 'all' && styles.filterChipTextActive]}
                    icon={() => <MapPin size={12} color={selectedBranchFilter !== 'all' ? COLORS.white : COLORS.muted} />}
                  >
                    {selectedBranchFilter === 'all' ? 'All Branches' : selectedBranchFilter}
                  </Chip>

                  <Chip
                    selected={selectedDoctorFilter !== 'all'}
                    onPress={() => setDoctorModalVisible(true)}
                    style={[styles.filterChip, selectedDoctorFilter !== 'all' && styles.filterChipActive]}
                    textStyle={[styles.filterChipText, selectedDoctorFilter !== 'all' && styles.filterChipTextActive]}
                    icon={() => <UserCheck size={12} color={selectedDoctorFilter !== 'all' ? COLORS.white : COLORS.muted} />}
                  >
                    {selectedDoctorFilter === 'all' ? 'All Doctors' : selectedDoctorFilter}
                  </Chip>

                  {(selectedBranchFilter !== 'all' || selectedDoctorFilter !== 'all' || selectedDate !== null) && (
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedBranchFilter('all');
                        setSelectedDoctorFilter('all');
                        setSelectedDate(null);
                      }}
                      style={styles.clearAllFiltersBtn}
                    >
                      <Text style={styles.clearAllFiltersText}>Reset Filters</Text>
                    </TouchableOpacity>
                  )}
                </ScrollView>
              </View>

              {/* PREMIUM OUTLINED SEARCH BAR */}
              <View style={styles.searchContainer}>
                <View style={[styles.searchBarWrapper, isSearchApplied && styles.searchBarWrapperActive]}>
                  <Search size={18} color={isSearchApplied ? COLORS.secondary : '#94a3b8'} style={{ marginRight: 6 }} />
                  <TextInput
                    placeholder="Search name, phone, or doctor..."
                    placeholderTextColor="#94a3b8"
                    value={searchQuery}
                    onChangeText={handleLiveSearch}
                    onSubmitEditing={handleSearchClick}
                    style={styles.searchFieldInput}
                    returnKeyType="search"
                  />
                  {searchQuery ? (
                    <TouchableOpacity onPress={handleClearFilter} style={styles.clearSearchBtn}>
                      <X size={16} color="#64748b" />
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={[
                      styles.searchSubmitBtn,
                      searchQuery.trim() ? styles.searchSubmitBtnActive : styles.searchSubmitBtnDisabled
                    ]}
                    onPress={handleSearchClick}
                    disabled={!searchQuery.trim()}
                  >
                    <Text style={[
                      styles.searchSubmitBtnText,
                      searchQuery.trim() ? styles.searchSubmitBtnTextActive : styles.searchSubmitBtnTextDisabled
                    ]}>
                      Go
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* LIVE PATIENT LISTING HEADER */}
              <View style={[styles.sectionHeaderRow, { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }]}>
                <Text style={styles.sectionHeadingText}>
                  {isSearchApplied ? `Search Results (${filteredPatients.length})` : `All Registrations (${allPatients.length})`}
                </Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={[styles.emptyContainer, { paddingHorizontal: 16 }]}>
              <Clipboard size={44} color={COLORS.border} />
              <Text style={styles.emptyText}>No matching patient records found.</Text>
            </View>
          }
          ListFooterComponent={<View style={{ height: 110 }} />}
        />
      )}

      {/* NATIVE DATETIME PICKER */}
      {showDatePicker && (
        <DateTimePicker
          value={selectedDate || new Date()}
          mode="date"
          display="default"
          onChange={(event, date) => {
            setShowDatePicker(false);
            if (date) {
              setSelectedDate(date);
            }
          }}
        />
      )}

      {/* Branch Selection Modal */}
      <Modal
        visible={branchModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBranchModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setBranchModalVisible(false)}
          />
          <View style={styles.filterModalContent}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.filterModalTitle}>Select Branch</Text>
              <TouchableOpacity onPress={() => setBranchModalVisible(false)}>
                <X size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                style={[
                  styles.filterItemRow,
                  selectedBranchFilter === 'all' && styles.filterItemRowActive
                ]}
                onPress={() => {
                  setSelectedBranchFilter('all');
                  setBranchModalVisible(false);
                }}
              >
                <Text style={[
                  styles.filterItemText,
                  selectedBranchFilter === 'all' && styles.filterItemTextActive
                ]}>
                  All Branches
                </Text>
              </TouchableOpacity>
              {uniqueBranches.map((branch) => (
                <TouchableOpacity
                  key={branch}
                  style={[
                    styles.filterItemRow,
                    selectedBranchFilter === branch && styles.filterItemRowActive
                  ]}
                  onPress={() => {
                    setSelectedBranchFilter(branch);
                    setBranchModalVisible(false);
                  }}
                >
                  <Text style={[
                    styles.filterItemText,
                    selectedBranchFilter === branch && styles.filterItemTextActive
                  ]}>
                    {branch}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Doctor Selection Modal */}
      <Modal
        visible={doctorModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDoctorModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setDoctorModalVisible(false)}
          />
          <View style={styles.filterModalContent}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.filterModalTitle}>Select Doctor</Text>
              <TouchableOpacity onPress={() => setDoctorModalVisible(false)}>
                <X size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                style={[
                  styles.filterItemRow,
                  selectedDoctorFilter === 'all' && styles.filterItemRowActive
                ]}
                onPress={() => {
                  setSelectedDoctorFilter('all');
                  setDoctorModalVisible(false);
                }}
              >
                <Text style={[
                  styles.filterItemText,
                  selectedDoctorFilter === 'all' && styles.filterItemTextActive
                ]}>
                  All Doctors
                </Text>
              </TouchableOpacity>
              {uniqueDoctors.map((docName) => (
                <TouchableOpacity
                  key={docName}
                  style={[
                    styles.filterItemRow,
                    selectedDoctorFilter === docName && styles.filterItemRowActive
                  ]}
                  onPress={() => {
                    setSelectedDoctorFilter(docName);
                    setDoctorModalVisible(false);
                  }}
                >
                  <Text style={[
                    styles.filterItemText,
                    selectedDoctorFilter === docName && styles.filterItemTextActive
                  ]}>
                    {docName}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* Reschedule Modal */}
      <Modal
        visible={rescheduleModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRescheduleModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.filterModalContent}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.filterModalTitle}>Reschedule Patient</Text>
              <TouchableOpacity onPress={() => setRescheduleModalVisible(false)}>
                <X size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.muted, marginBottom: 12 }}>
                Patient: {rescheduleItem?.fullName}
              </Text>

              {/* Date Selection */}
              <Text style={styles.inputLabel}>Select Date</Text>
              <TouchableOpacity
                style={styles.pickerTrigger}
                onPress={() => setShowRescheduleDatePicker(true)}
              >
                <Calendar size={16} color={COLORS.secondary} style={{ marginRight: 8 }} />
                <Text style={{ color: COLORS.text, fontWeight: '600' }}>
                  {rescheduleDate.toLocaleDateString('en-GB')}
                </Text>
              </TouchableOpacity>

              {showRescheduleDatePicker && (
                <DateTimePicker
                  value={rescheduleDate}
                  mode="date"
                  display="default"
                  onChange={(event, date) => {
                    setShowRescheduleDatePicker(false);
                    if (date) {
                      setRescheduleDate(date);
                    }
                  }}
                />
              )}

              {/* Branch Selection */}
              <Text style={styles.inputLabel}>Select Branch</Text>
              <View style={styles.pickerWrapper}>
                {CANONICAL_BRANCHES.map(branch => (
                  <TouchableOpacity
                    key={branch}
                    style={[
                      styles.pickerItem,
                      rescheduleBranch === branch && styles.pickerItemActive
                    ]}
                    onPress={() => setRescheduleBranch(branch)}
                  >
                    <Text style={[
                      styles.pickerItemText,
                      rescheduleBranch === branch && styles.pickerItemTextActive
                    ]}>
                      {branch}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Doctor Selection */}
              <Text style={styles.inputLabel}>Select Doctor</Text>
              <View style={styles.pickerWrapper}>
                {CANONICAL_DOCTORS.map(docName => (
                  <TouchableOpacity
                    key={docName}
                    style={[
                      styles.pickerItem,
                      rescheduleDoctor === docName && styles.pickerItemActive
                    ]}
                    onPress={() => setRescheduleDoctor(docName)}
                  >
                    <Text style={[
                      styles.pickerItemText,
                      rescheduleDoctor === docName && styles.pickerItemTextActive
                    ]}>
                      {docName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.modalActionButtons}>
                <Button
                  mode="contained"
                  onPress={handleRescheduleSubmit}
                  style={styles.confirmBtn}
                  buttonColor={COLORS.secondary}
                >
                  Confirm
                </Button>
                <Button
                  mode="outlined"
                  onPress={() => setRescheduleModalVisible(false)}
                  style={styles.cancelBtn}
                  textColor={COLORS.muted}
                >
                  Cancel
                </Button>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  // Header Style
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, letterSpacing: -0.2 },
  headerSubtitle: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  refreshBtnCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f0f7ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileBtnCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center'
  },

  // Stats Counters Row - Smaller and more compact matching user requests
  statsBar: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 10 },
  statBoxContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    elevation: 2,
    shadowColor: 'rgba(0,0,0,0.02)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  statBoxVal: { fontSize: 13, fontWeight: '900', color: COLORS.text, marginRight: 5 },
  statBoxLabel: { fontSize: 9, color: COLORS.muted, fontWeight: '700', textTransform: 'uppercase' },

  // Segmented Control
  segmentedControl: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  segmentBtnTextActive: {
    color: '#0f172a',
    fontWeight: '700',
  },

  // Outlined Searchbar Wrapper w/ Action Button
  searchContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, backgroundColor: COLORS.background },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 16,
    backgroundColor: COLORS.white,
    height: 46,
    paddingLeft: 12,
    paddingRight: 6,
  },
  searchBarWrapperActive: {
    borderColor: COLORS.secondary,
    backgroundColor: '#f8fafc',
  },
  searchFieldInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
    height: '100%',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  clearSearchBtn: {
    padding: 6,
    marginRight: 4,
  },
  searchSubmitBtn: {
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchSubmitBtnActive: {
    backgroundColor: COLORS.secondary,
  },
  searchSubmitBtnDisabled: {
    backgroundColor: '#f1f5f9',
  },
  searchSubmitBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  searchSubmitBtnTextActive: {
    color: '#ffffff',
  },
  searchSubmitBtnTextDisabled: {
    color: '#94a3b8',
  },

  // Patient scroll list view
  contentScroll: { paddingBottom: 110 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionHeadingText: { fontSize: 13, fontWeight: '800', color: COLORS.text, letterSpacing: -0.1 },

  // High-fidelity Patient Cards styles
  patientCard: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 12,
    elevation: 1,
    shadowColor: 'rgba(0,0,0,0.01)',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  patientName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  patientRegId: { fontSize: 12, color: COLORS.secondary, fontWeight: '600' },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  patientInfoText: { fontSize: 11, color: COLORS.muted, fontWeight: '500' },
  patientInfoDot: { fontSize: 11, color: '#cbd5e1' },
  viewDetailsArrow: { padding: 4, marginLeft: 4 },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  metaChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  tagChipStyle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tagChipText: { fontSize: 10, color: COLORS.muted, fontWeight: '600', maxWidth: 90 },

  // Status Badge styles
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1
  },
  statusBadgeText: { fontSize: 10, fontWeight: '800' },

  emptyContainer: { alignItems: 'center', marginTop: 60 },
  emptyText: { marginTop: 12, color: COLORS.muted, fontSize: 13, fontWeight: '600' },

  // FAB placed above universal simulated tab bar
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 105,
    backgroundColor: COLORS.primary,
    borderRadius: 16
  },

  // Simulated bottom nav tab styling matching dashboard
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 90,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 20,
    elevation: 20,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.05,
    shadowRadius: 10
  },
  navItem: { alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 10, fontWeight: '700', color: COLORS.muted },
  punchNavCircle: { alignItems: 'center', marginTop: -40 },
  punchCircleInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#4f46e5',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
  },
  onlineBadge: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  onlineBadgeText: {
    color: '#1e40af',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  filterChipsRow: {
    paddingVertical: 10,
    backgroundColor: COLORS.background,
  },
  filterChip: {
    backgroundColor: COLORS.white,
    borderColor: '#cbd5e1',
    borderWidth: 1,
    borderRadius: 20,
    height: 36,
  },
  filterChipActive: {
    backgroundColor: COLORS.secondary,
    borderColor: COLORS.secondary,
  },
  filterChipText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  clearAllFiltersBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 36,
  },
  clearAllFiltersText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterModalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    width: '85%',
    maxHeight: '70%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 24,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  filterModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  filterItemRow: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    borderRadius: 8,
  },
  filterItemRowActive: {
    backgroundColor: COLORS.secondary + '10',
  },
  filterItemText: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  filterItemTextActive: {
    color: COLORS.secondary,
    fontWeight: '700',
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  iconCircleGreen: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: '#25d366',
    backgroundColor: 'rgba(37,211,102,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleBlue: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: '#258ec8',
    backgroundColor: 'rgba(37,142,200,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnSmall: {
    borderColor: COLORS.secondary,
    borderWidth: 1,
    borderRadius: 8,
  },
  actionBtnLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.secondary,
    marginVertical: 4,
    marginHorizontal: 8,
  },
  queueControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
  },
  queueBtn: {
    margin: 0,
    padding: 0,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 12,
    marginBottom: 6,
  },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#f8fafc',
  },
  pickerWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  pickerItem: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  pickerItemActive: {
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.secondary + '15',
  },
  pickerItemText: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: '600',
  },
  pickerItemTextActive: {
    color: COLORS.secondary,
    fontWeight: '800',
  },
  modalActionButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 20,
    marginBottom: 10,
  },
  confirmBtn: {
    flex: 1,
    borderRadius: 10,
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 10,
    borderColor: COLORS.border,
  },
});

export default ReceptionPanel;