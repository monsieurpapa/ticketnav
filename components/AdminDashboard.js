const AdminDashboard = ({ user, onNavigate, onBack, language }) => {
    const [activeTab, setActiveTab] = React.useState('pending');
    const [users, setUsers] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');
    const [searchTerm, setSearchTerm] = React.useState('');
    const [filteredUsers, setFilteredUsers] = React.useState([]);

    const t = translations[language];

    React.useEffect(() => {
        fetchUsers();
    }, []);

    React.useEffect(() => {
        filterUsers();
    }, [users, searchTerm, activeTab]);

    const fetchUsers = async () => {
        setLoading(true);
        setError('');
        
        try {
            const response = await api.get('/admin/users');
            if (response.data.success) {
                setUsers(response.data.users);
            } else {
                setError(response.data.message || 'Failed to load users');
            }
        } catch (error) {
            console.error('Error fetching users:', error);
            setError('Failed to load users');
        } finally {
            setLoading(false);
        }
    };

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

    const getStatusColor = (status) => {
        const colors = {
            pending: 'var(--warning)',
            approved: 'var(--success)',
            rejected: 'var(--danger)'
        };
        return colors[status] || 'var(--gray)';
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString(language, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const tabs = [
        { id: 'pending', label: t.pendingApprovals, count: users.filter(u => u.status === 'pending').length },
        { id: 'approved', label: t.approved, count: users.filter(u => u.status === 'approved').length },
        { id: 'rejected', label: t.rejected, count: users.filter(u => u.status === 'rejected').length },
        { id: 'all', label: t.allUsers, count: users.length }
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
                {!loading && (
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
            </div>
        </div>
    );
};
