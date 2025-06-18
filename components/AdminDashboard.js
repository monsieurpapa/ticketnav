/**
 * The AdminDashboard component provides a user interface for administrators to manage users and schedules.
 * @param {object} props - The component's props.
 * @param {object} props.user - The current user object.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered AdminDashboard component.
 */
import React from 'react';
import api from '../utils/api';
import translations from '../utils/translations';


const AdminDashboard = ({ user, onNavigate, onBack, language }) => {
    const [activeTab, setActiveTab] = React.useState('pending');
    const [users, setUsers] = React.useState([]);
    const [schedules, setSchedules] = React.useState([]);
    const [companies, setCompanies] = React.useState([]);
    const [ships, setShips] = React.useState([]);
    const [routes, setRoutes] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');
    const [searchTerm, setSearchTerm] = React.useState('');
    const [filteredUsers, setFilteredUsers] = React.useState([]);
    const [editingSchedule, setEditingSchedule] = React.useState(null);
    const [showScheduleForm, setShowScheduleForm] = React.useState(false);
    const [newSchedule, setNewSchedule] = React.useState({
        shipId: '',
        routeId: '',
        departureTime: '',
        departureDate: '',
        arrivalTime: '',
        priceNormal: 25,
        priceMiddle: 40,
        priceVip: 60
    });

    const t = translations[language];

    React.useEffect(() => {
        fetchInitialData();
    }, []);

    React.useEffect(() => {
        filterUsers();
    }, [users, searchTerm, activeTab]);

    React.useEffect(() => {
        if (activeTab === 'schedules') {
            fetchScheduleData();
        }
    }, [activeTab]);

    /**
     * Fetches the initial data required for the admin dashboard, including users, companies, and routes.
     */
    const fetchInitialData = async () => {
        setLoading(true);
        setError('');
        
        try {
            // Fetch users
            const usersResponse = await api.get('/admin/users');
            if (usersResponse.data.success) {
                setUsers(usersResponse.data.users);
            }

            // Fetch companies, ships, and routes for schedule management
            const [companiesRes, routesRes] = await Promise.all([
                api.get('/companies'),
                api.get('/routes')
            ]);

            if (companiesRes.data.success) setCompanies(companiesRes.data.companies);
            if (routesRes.data.success) setRoutes(routesRes.data.routes);

        } catch (error) {
            console.error('Error fetching initial data:', error);
            setError('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    /**
     * Fetches the schedule data and all ships for schedule management.
     */
    const fetchScheduleData = async () => {
        try {
            const scheduleResponse = await api.get('/admin/schedules');
            if (scheduleResponse.data.success) {
                setSchedules(scheduleResponse.data.schedules);
            }

            // Fetch all ships for schedule management
            const allShips = [];
            for (const company of companies) {
                try {
                    const shipsResponse = await api.get(`/ships/${company.id}`);
                    if (shipsResponse.data.success) {
                        const shipsWithCompany = shipsResponse.data.ships.map(ship => ({
                            ...ship,
                            company_name: company.name
                        }));
                        allShips.push(...shipsWithCompany);
                    }
                } catch (error) {
                    console.error(`Error fetching ships for company ${company.id}:`, error);
                }
            }
            setShips(allShips);

        } catch (error) {
            console.error('Error fetching schedule data:', error);
            setError('Failed to load schedule data');
        }
    };

    /**
     * Filters the list of users based on the active tab and search term.
     */
    const filterUsers = () => {
        let filtered = users;

        // Filter by tab (status)
        if (activeTab !== 'all') {
            filtered = filtered.filter(user => user.status === activeTab);
        }

        // Filter by search term
        if (searchTerm) {
            filtered = filtered.filter(user => 
                user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                user.phone?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        // Sort by creation date (newest first)
        filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        setFilteredUsers(filtered);
    };

    /**
     * Handles the update of a user's status (e.g., 'approved', 'rejected').
     * @param {number} userId - The ID of the user to update.
     * @param {string} newStatus - The new status to set for the user.
     */
    const handleUserStatusUpdate = async (userId, newStatus) => {
        try {
            const response = await api.put(`/admin/users/${userId}/status`, { status: newStatus });
            
            if (response.data.success) {
                setSuccess(newStatus === 'approved' ? t.userApproved : t.userRejected);
                
                // Update user in local state
                setUsers(prevUsers => 
                    prevUsers.map(user => 
                        user.id === userId ? { ...user, status: newStatus } : user
                    )
                );
                
                // Clear success message after 3 seconds
                setTimeout(() => setSuccess(''), 3000);
            } else {
                setError(response.data.message || 'Failed to update user status');
            }
        } catch (error) {
            console.error('Error updating user status:', error);
            setError('Failed to update user status');
        }
    };

    // Schedule management functions
    /**
     * Handles the submission of the form to add a new schedule.
     * @param {object} e - The form submission event.
     */
    const handleAddSchedule = async (e) => {
        e.preventDefault();
        try {
            const response = await api.post('/admin/schedules', newSchedule);
            if (response.data.success) {
                setSuccess('Schedule created successfully');
                setNewSchedule({
                    shipId: '',
                    routeId: '',
                    departureTime: '',
                    departureDate: '',
                    arrivalTime: '',
                    priceNormal: 25,
                    priceMiddle: 40,
                    priceVip: 60
                });
                setShowScheduleForm(false);
                fetchScheduleData();
                setTimeout(() => setSuccess(''), 3000);
            } else {
                setError(response.data.message || 'Failed to create schedule');
            }
        } catch (error) {
            console.error('Error creating schedule:', error);
            setError('Failed to create schedule');
        }
    };

    /**
     * Sets the state to edit an existing schedule.
     * @param {object} schedule - The schedule object to edit.
     */
    const handleEditSchedule = (schedule) => {
        setEditingSchedule(schedule);
        setNewSchedule({
            shipId: schedule.ship_id,
            routeId: schedule.route_id,
            departureTime: schedule.departure_time,
            departureDate: schedule.departure_date,
            arrivalTime: schedule.arrival_time,
            priceNormal: schedule.price_normal,
            priceMiddle: schedule.price_middle,
            priceVip: schedule.price_vip
        });
        setShowScheduleForm(true);
    };

    /**
     * Handles the submission of the form to update an existing schedule.
     * @param {object} e - The form submission event.
     */
    const handleUpdateSchedule = async (e) => {
        e.preventDefault();
        try {
            const response = await api.put(`/admin/schedules/${editingSchedule.id}`, newSchedule);
            if (response.data.success) {
                setSuccess('Schedule updated successfully');
                setEditingSchedule(null);
                setNewSchedule({
                    shipId: '',
                    routeId: '',
                    departureTime: '',
                    departureDate: '',
                    arrivalTime: '',
                    priceNormal: 25,
                    priceMiddle: 40,
                    priceVip: 60
                });
                setShowScheduleForm(false);
                fetchScheduleData();
                setTimeout(() => setSuccess(''), 3000);
            } else {
                setError(response.data.message || 'Failed to update schedule');
            }
        } catch (error) {
            console.error('Error updating schedule:', error);
            setError('Failed to update schedule');
        }
    };

    /**
     * Handles the deletion of a schedule.
     * @param {number} scheduleId - The ID of the schedule to delete.
     */
    const handleDeleteSchedule = async (scheduleId) => {
        if (!confirm('Are you sure you want to delete this schedule?')) return;
        
        try {
            const response = await api.delete(`/admin/schedules/${scheduleId}`);
            if (response.data.success) {
                setSuccess('Schedule deleted successfully');
                fetchScheduleData();
                setTimeout(() => setSuccess(''), 3000);
            } else {
                setError(response.data.message || 'Failed to delete schedule');
            }
        } catch (error) {
            console.error('Error deleting schedule:', error);
            setError('Failed to delete schedule');
        }
    };

    /**
     * Cancels the schedule form, resetting its state.
     */
    const cancelScheduleForm = () => {
        setShowScheduleForm(false);
        setEditingSchedule(null);
        setNewSchedule({
            shipId: '',
            routeId: '',
            departureTime: '',
            departureDate: '',
            arrivalTime: '',
            priceNormal: 25,
            priceMiddle: 40,
            priceVip: 60
        });
    };

    /**
     * Gets the color associated with a user status.
     * @param {string} status - The user status.
     * @returns {string} The color code for the status.
     */
    const getStatusColor = (status) => {
        const colors = {
            pending: 'var(--warning)',
            approved: 'var(--success)',
            rejected: 'var(--danger)'
        };
        return colors[status] || 'var(--gray)';
    };

    /**
     * Formats a date string into a localized date and time format.
     * @param {string} dateString - The date string to format.
     * @returns {string} The formatted date string.
     */
    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString(language, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    /**
     * Formats a time string into a localized time format.
     * @param {string} time - The time string to format.
     * @returns {string} The formatted time string.
     */
    const formatTime = (time) => {
        return new Date(`2000-01-01T${time}`).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    };

    const tabs = [
        { id: 'pending', label: t.pendingApprovals, count: users.filter(u => u.status === 'pending').length },
        { id: 'approved', label: t.approved, count: users.filter(u => u.status === 'approved').length },
        { id: 'rejected', label: t.rejected, count: users.filter(u => u.status === 'rejected').length },
        { id: 'all', label: t.allUsers, count: users.length },
        { id: 'schedules', label: 'Schedule Management', count: schedules.length },

    ];

    return (
        <div className="min-vh-100 pb-5" style={{ background: 'linear-gradient(135deg, var(--light-blue) 0%, var(--white) 100%)' }}>
            {/* Header */}
            <div className="nautical-header">
                <div className="container">
                    <div className="row align-items-center">
                        <div className="col-auto">
                            <button className="btn btn-outline-light btn-sm" onClick={onBack}>
                                <i className="fas fa-arrow-left"></i>
                            </button>
                        </div>
                        <div className="col">
                            <h1 className="h5 mb-0">
                                <i className="fas fa-users-cog me-2"></i>
                                {t.adminPanel}
                            </h1>
                            <p className="mb-0 opacity-75 small">{t.userManagement}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container py-4">
                {/* Messages */}
                {error && (
                    <div className="alert alert-danger alert-dismissible" role="alert">
                        <i className="fas fa-exclamation-triangle me-2"></i>
                        {error}
                        <button type="button" className="btn-close" onClick={() => setError('')}></button>
                    </div>
                )}

                {success && (
                    <div className="alert alert-success alert-dismissible" role="alert">
                        <i className="fas fa-check-circle me-2"></i>
                        {success}
                        <button type="button" className="btn-close" onClick={() => setSuccess('')}></button>
                    </div>
                )}

                {/* Admin Stats */}
                <div className="row mb-4">
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-clock fa-2x text-warning mb-2"></i>
                                <h6 className="card-title">Pending Approvals</h6>
                                <h4 className="text-warning">{users.filter(u => u.status === 'pending').length}</h4>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-check-circle fa-2x text-success mb-2"></i>
                                <h6 className="card-title">Approved Users</h6>
                                <h4 className="text-success">{users.filter(u => u.status === 'approved').length}</h4>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-times-circle fa-2x text-danger mb-2"></i>
                                <h6 className="card-title">Rejected Users</h6>
                                <h4 className="text-danger">{users.filter(u => u.status === 'rejected').length}</h4>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-users fa-2x text-primary mb-2"></i>
                                <h6 className="card-title">Total Users</h6>
                                <h4 className="text-primary">{users.length}</h4>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="card mb-4 border-0 shadow-sm">
                    <div className="card-body">
                        <div className="form-floating">
                            <input
                                type="text"
                                className="form-control"
                                id="searchInput"
                                placeholder="Search users..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <label htmlFor="searchInput">
                                <i className="fas fa-search me-2"></i>
                                Search users by name or phone...
                            </label>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="admin-tabs">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            className={`admin-tab ${activeTab === tab.id ? 'active' : ''}`}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            {tab.label} ({tab.count})
                        </button>
                    ))}
                </div>

                {/* Loading State */}
                {loading && (
                    <div className="text-center py-5">
                        <div className="spinner-border text-primary mb-3" role="status">
                            <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted">Loading users...</p>
                    </div>
                )}

                {/* Users List */}
                {!loading && activeTab !== 'schedules' && (
                    <div className="card border-0 shadow-sm">
                        <div className="card-body">
                            {filteredUsers.length === 0 ? (
                                <div className="text-center py-5">
                                    <i className="fas fa-users fa-3x text-muted mb-3"></i>
                                    <h5 className="text-muted">No users found</h5>
                                    <p className="text-muted">
                                        {searchTerm ? 'No users match your search criteria.' : `No ${activeTab === 'all' ? '' : activeTab} users found.`}
                                    </p>
                                </div>
                            ) : (
                                <div className="row">
                                    {filteredUsers.map((user, index) => (
                                        <div key={user.id} className="col-lg-6 mb-4">
                                            <div className="user-profile-preview">
                                                {/* User Avatar */}
                                                <div className="user-avatar">
                                                    {user.full_name?.charAt(0) || user.phone?.charAt(0) || 'U'}
                                                </div>

                                                {/* User Info */}
                                                <div className="flex-grow-1">
                                                    <h6 className="mb-1">{user.full_name || 'Unknown User'}</h6>
                                                    <p className="text-muted small mb-1">{user.phone}</p>
                                                    <small className="text-muted">
                                                        <i className="fas fa-clock me-1"></i>
                                                        Registered: {formatDate(user.created_at)}
                                                    </small>
                                                </div>

                                                {/* ID Photo */}
                                                <div className="me-3">
                                                    {user.id_photo ? (
                                                        <img
                                                            src={`/uploads/${user.id_photo}`}
                                                            alt="ID Photo"
                                                            className="user-id-photo"
                                                            onClick={() => window.open(`/uploads/${user.id_photo}`, '_blank')}
                                                            style={{ cursor: 'pointer' }}
                                                        />
                                                    ) : (
                                                        <div 
                                                            className="user-id-photo d-flex align-items-center justify-content-center bg-light"
                                                            style={{ color: 'var(--gray)' }}
                                                        >
                                                            <i className="fas fa-image"></i>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Status and Actions */}
                                                <div className="text-end">
                                                    <div className="mb-2">
                                                        <span 
                                                            className="status-badge"
                                                            style={{ backgroundColor: getStatusColor(user.status) }}
                                                        >
                                                            {t[user.status] || user.status}
                                                        </span>
                                                    </div>
                                                    
                                                    {user.status === 'pending' && (
                                                        <div className="btn-group btn-group-sm" role="group">
                                                            <button
                                                                className="btn btn-outline-success"
                                                                onClick={() => handleUserStatusUpdate(user.id, 'approved')}
                                                                title={t.approve}
                                                            >
                                                                <i className="fas fa-check"></i>
                                                            </button>
                                                            <button
                                                                className="btn btn-outline-danger"
                                                                onClick={() => handleUserStatusUpdate(user.id, 'rejected')}
                                                                title={t.reject}
                                                            >
                                                                <i className="fas fa-times"></i>
                                                            </button>
                                                        </div>
                                                    )}

                                                    {user.status === 'approved' && (
                                                        <button
                                                            className="btn btn-outline-warning btn-sm"
                                                            onClick={() => handleUserStatusUpdate(user.id, 'pending')}
                                                            title="Reset to Pending"
                                                        >
                                                            <i className="fas fa-undo"></i>
                                                        </button>
                                                    )}

                                                    {user.status === 'rejected' && (
                                                        <div className="btn-group btn-group-sm" role="group">
                                                            <button
                                                                className="btn btn-outline-success"
                                                                onClick={() => handleUserStatusUpdate(user.id, 'approved')}
                                                                title={t.approve}
                                                            >
                                                                <i className="fas fa-check"></i>
                                                            </button>
                                                            <button
                                                                className="btn btn-outline-warning"
                                                                onClick={() => handleUserStatusUpdate(user.id, 'pending')}
                                                                title="Reset to Pending"
                                                            >
                                                                <i className="fas fa-undo"></i>
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Schedule Management */}
                {activeTab === 'userManagement' && (
                    <UserManagement />
                )}

                {activeTab === 'schedules' && (
                    <div>
                        {/* Add Schedule Button */}
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <h5 className="mb-0">
                                <i className="fas fa-calendar-alt me-2"></i>
                                Schedule Management
                            </h5>
                            <button
                                className="btn btn-nautical"
                                onClick={() => setShowScheduleForm(true)}
                                disabled={showScheduleForm}
                            >
                                <i className="fas fa-plus me-2"></i>
                                Add New Schedule
                            </button>
                        </div>

                        {/* Schedule Form */}
                        {showScheduleForm && (
                            <div className="card mb-4 border-0 shadow-sm">
                                <div className="card-body">
                                    <div className="d-flex justify-content-between align-items-center mb-3">
                                        <h6 className="card-title mb-0">
                                            {editingSchedule ? 'Edit Schedule' : 'Add New Schedule'}
                                        </h6>
                                        <button
                                            className="btn btn-outline-secondary btn-sm"
                                            onClick={cancelScheduleForm}
                                        >
                                            <i className="fas fa-times"></i>
                                        </button>
                                    </div>
                                    
                                    <form onSubmit={editingSchedule ? handleUpdateSchedule : handleAddSchedule}>
                                        <div className="row">
                                            <div className="col-md-6">
                                                <div className="form-floating mb-3">
                                                    <select
                                                        className="form-select"
                                                        id="shipSelect"
                                                        value={newSchedule.shipId}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, shipId: e.target.value })}
                                                        required
                                                    >
                                                        <option value="">Select Ship</option>
                                                        {ships.map(ship => (
                                                            <option key={ship.id} value={ship.id}>
                                                                {ship.name} ({ship.company_name})
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <label htmlFor="shipSelect">Ship</label>
                                                </div>
                                            </div>
                                            <div className="col-md-6">
                                                <div className="form-floating mb-3">
                                                    <select
                                                        className="form-select"
                                                        id="routeSelect"
                                                        value={newSchedule.routeId}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, routeId: e.target.value })}
                                                        required
                                                    >
                                                        <option value="">Select Route</option>
                                                        {routes.map(route => (
                                                            <option key={route.id} value={route.id}>
                                                                {route.from_location} → {route.to_location}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <label htmlFor="routeSelect">Route</label>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div className="row">
                                            <div className="col-md-4">
                                                <div className="form-floating mb-3">
                                                    <input
                                                        type="date"
                                                        className="form-control"
                                                        id="departureDate"
                                                        value={newSchedule.departureDate}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, departureDate: e.target.value })}
                                                        required
                                                    />
                                                    <label htmlFor="departureDate">Departure Date</label>
                                                </div>
                                            </div>
                                            <div className="col-md-4">
                                                <div className="form-floating mb-3">
                                                    <input
                                                        type="time"
                                                        className="form-control"
                                                        id="departureTime"
                                                        value={newSchedule.departureTime}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, departureTime: e.target.value })}
                                                        required
                                                    />
                                                    <label htmlFor="departureTime">Departure Time</label>
                                                </div>
                                            </div>
                                            <div className="col-md-4">
                                                <div className="form-floating mb-3">
                                                    <input
                                                        type="time"
                                                        className="form-control"
                                                        id="arrivalTime"
                                                        value={newSchedule.arrivalTime}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, arrivalTime: e.target.value })}
                                                    />
                                                    <label htmlFor="arrivalTime">Arrival Time</label>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="row">
                                            <div className="col-md-4">
                                                <div className="form-floating mb-3">
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        className="form-control"
                                                        id="priceNormal"
                                                        value={newSchedule.priceNormal}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, priceNormal: e.target.value })}
                                                        required
                                                    />
                                                    <label htmlFor="priceNormal">Normal Class Price ($)</label>
                                                </div>
                                            </div>
                                            <div className="col-md-4">
                                                <div className="form-floating mb-3">
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        className="form-control"
                                                        id="priceMiddle"
                                                        value={newSchedule.priceMiddle}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, priceMiddle: e.target.value })}
                                                        required
                                                    />
                                                    <label htmlFor="priceMiddle">Middle Class Price ($)</label>
                                                </div>
                                            </div>
                                            <div className="col-md-4">
                                                <div className="form-floating mb-3">
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        className="form-control"
                                                        id="priceVip"
                                                        value={newSchedule.priceVip}
                                                        onChange={(e) => setNewSchedule({ ...newSchedule, priceVip: e.target.value })}
                                                        required
                                                    />
                                                    <label htmlFor="priceVip">VIP Class Price ($)</label>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="d-flex gap-2">
                                            <button type="submit" className="btn btn-nautical">
                                                <i className={`fas ${editingSchedule ? 'fa-save' : 'fa-plus'} me-2`}></i>
                                                {editingSchedule ? 'Update Schedule' : 'Create Schedule'}
                                            </button>
                                            <button type="button" className="btn btn-outline-secondary" onClick={cancelScheduleForm}>
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        )}

                        {/* Schedules List */}
                        <div className="card border-0 shadow-sm">
                            <div className="card-body">
                                {schedules.length === 0 ? (
                                    <div className="text-center py-5">
                                        <i className="fas fa-calendar-alt fa-3x text-muted mb-3"></i>
                                        <h5 className="text-muted">No schedules found</h5>
                                        <p className="text-muted">Create your first schedule to get started.</p>
                                    </div>
                                ) : (
                                    <div className="table-responsive">
                                        <table className="table table-hover">
                                            <thead className="table-light">
                                                <tr>
                                                    <th>Ship</th>
                                                    <th>Route</th>
                                                    <th>Date</th>
                                                    <th>Departure</th>
                                                    <th>Arrival</th>
                                                    <th>Prices ($)</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {schedules.map((schedule) => (
                                                    <tr key={schedule.id}>
                                                        <td>
                                                            <div>
                                                                <strong>{schedule.ship_name}</strong>
                                                                <br />
                                                                <small className="text-muted">{schedule.company_name}</small>
                                                            </div>
                                                        </td>
                                                        <td>
                                                            <span className="badge bg-info">
                                                                {schedule.from_location} → {schedule.to_location}
                                                            </span>
                                                        </td>
                                                        <td>{formatDate(schedule.departure_date)}</td>
                                                        <td>{formatTime(schedule.departure_time)}</td>
                                                        <td>{schedule.arrival_time ? formatTime(schedule.arrival_time) : 'N/A'}</td>
                                                        <td>
                                                            <div className="small">
                                                                <div>Normal: ${schedule.price_normal}</div>
                                                                <div>Middle: ${schedule.price_middle}</div>
                                                                <div>VIP: ${schedule.price_vip}</div>
                                                            </div>
                                                        </td>
                                                        <td>
                                                            <div className="btn-group btn-group-sm" role="group">
                                                                <button
                                                                    className="btn btn-outline-primary"
                                                                    onClick={() => handleEditSchedule(schedule)}
                                                                    title="Edit Schedule"
                                                                >
                                                                    <i className="fas fa-edit"></i>
                                                                </button>
                                                                <button
                                                                    className="btn btn-outline-danger"
                                                                    onClick={() => handleDeleteSchedule(schedule.id)}
                                                                    title="Delete Schedule"
                                                                >
                                                                    <i className="fas fa-trash"></i>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
