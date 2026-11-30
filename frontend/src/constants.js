export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const URGENCY_LEVELS = ['normal', 'urgent', 'critical'];

export const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '-');

export const todayISO = () => new Date().toISOString().slice(0, 10);
