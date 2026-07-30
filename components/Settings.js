/**
 * The Settings component allows the user to manage their account and application settings.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @param {function} props.onLanguageChange - A function to change the application language.
 * @returns {JSX.Element} The rendered Settings component.
 */
/**
 * The Settings component allows the user to manage their account and application settings.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @param {function} props.onLanguageChange - A function to change the application language.
 * @returns {JSX.Element} The rendered Settings component.
 */
const Settings = ({ onNavigate, onBack, language, onLanguageChange }) => {
    const [currentUser, setCurrentUser] = React.useState(null);
    const [notifications, setNotifications] = React.useState(true);
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');

    // Edit Profile State
    const [isEditingProfile, setIsEditingProfile] = React.useState(false);
    const [editFormData, setEditFormData] = React.useState({
        fullName: '',
        phone: ''
    });

    // Change Password State
    const [showChangePassword, setShowChangePassword] = React.useState(false);
    const [passwordData, setPasswordData] = React.useState({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: ''
    });

    const t = translations[language];

    React.useEffect(() => {
        fetchUserProfile();
        loadSettings();
    }, []);

    /**
     * Fetches the current user's profile information from the server.
     */
    const fetchUserProfile = async () => {
        try {
            const response = await api.get('/auth/verify');
            if (response.data.success) {
                setCurrentUser(response.data.user);
                setEditFormData({
                    fullName: response.data.user.full_name || '',
                    phone: response.data.user.phone || ''
                });
            }
        } catch (error) {
            console.error('Error fetching user profile:', error);
        }
    };

    /**
     * Loads user settings from local storage, such as notification preferences.
     */
    const loadSettings = () => {
        const savedNotifications = localStorage.getItem('notifications');
        if (savedNotifications !== null) {
            setNotifications(JSON.parse(savedNotifications));
        }
    };

    /**
     * Toggles the application language between English and French.
     */
    const handleLanguageToggle = () => {
        const newLanguage = language === 'en' ? 'fr' : 'en';
        onLanguageChange(newLanguage);
    };

    /**
     * Toggles notification settings and requests permission if enabled.
     */
    const handleNotificationToggle = () => {
        const newValue = !notifications;
        setNotifications(newValue);
        localStorage.setItem('notifications', JSON.stringify(newValue));

        if (newValue) {
            requestNotificationPermission();
        }
    };

    /**
     * Requests permission from the user to show browser notifications.
     */
    const requestNotificationPermission = async () => {
        if ('Notification' in window) {
            const permission = await Notification.requestPermission();
            if (permission === 'granted') {
                new Notification('Bateau Mobile', {
                    body: 'Notifications enabled successfully!',
                    icon: '/favicon.ico'
                });
            }
        }
    };

    /**
     * Handles user logout by clearing local storage and reloading the application.
     */
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.reload();
    };

    /**
     * Handles profile update submission.
     */
    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const response = await api.put('/users/profile', editFormData);

            if (response.data.success) {
                setCurrentUser(response.data.user);
                setSuccess(t.profileUpdated || "Profile updated successfully");
                setIsEditingProfile(false);
            } else {
                setError(response.data.message || t.errorOccurred || "An error occurred");
            }
        } catch (error) {
            console.error('Update profile error:', error);
            setError(error.response?.data?.message || t.errorOccurred || "An error occurred");
        } finally {
            setLoading(false);
        }
    };

    /**
     * Handles password change submission.
     */
    const handleChangePassword = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        if (passwordData.newPassword !== passwordData.confirmNewPassword) {
            setError(t.passwordsDoNotMatch || "Passwords do not match");
            setLoading(false);
            return;
        }

        try {
            const response = await api.post('/auth/change-password', {
                currentPassword: passwordData.currentPassword,
                newPassword: passwordData.newPassword
            });

            if (response.data.success) {
                setSuccess(t.passwordChanged || "Password changed successfully");
                setShowChangePassword(false);
                setPasswordData({
                    currentPassword: '',
                    newPassword: '',
                    confirmNewPassword: ''
                });
            } else {
                setError(response.data.message || t.errorOccurred || "An error occurred");
            }
        } catch (error) {
            console.error('Change password error:', error);
            setError(error.response?.data?.message || t.errorOccurred || "An error occurred");
        } finally {
            setLoading(false);
        }
    };

    const settingsSections = [
        {
            title: t.language,
            icon: 'fas fa-globe',
            items: [
                {
                    type: 'toggle',
                    label: `${t.english} / ${t.french}`,
                    value: language,
                    onChange: handleLanguageToggle,
                    displayValue: language === 'en' ? t.english : t.french
                }
            ]
        },
        {
            title: t.notifications,
            icon: 'fas fa-bell',
            items: [
                {
                    type: 'switch',
                    label: t.enableNotifications,
                    value: notifications,
                    onChange: handleNotificationToggle
                }
            ]
        },
        {
            title: t.account,
            icon: 'fas fa-user',
            items: [
                {
                    type: 'info',
                    label: 'Phone Number',
                    value: currentUser?.phone || '---'
                },
                {
                    type: 'info',
                    label: 'Full Name',
                    value: currentUser?.full_name || '---'
                },
                {
                    type: 'info',
                    label: 'Account Status',
                    value: currentUser?.status || '---',
                    badge: true
                },
                {
                    type: 'button',
                    label: t.changePassword,
                    icon: 'fas fa-lock',
                    action: () => setShowChangePassword(true)
                }
            ]
        },
        {
            title: t.aboutApp,
            icon: 'fas fa-info-circle',
            items: [
                {
                    type: 'info',
                    label: t.version,
                    value: '1.0.0'
                },
                {
                    type: 'button',
                    label: t.contactSupport,
                    icon: 'fas fa-headset',
                    action: () => {
                        window.open('mailto:support@bateaumobile.com?subject=Support Request');
                    }
                },
                {
                    type: 'button',
                    label: t.termsConditions,
                    icon: 'fas fa-file-contract',
                    action: () => {
                        window.open('/terms-and-conditions', '_blank');
                    }
                },
                {
                    type: 'button',
                    label: t.privacyPolicy,
                    icon: 'fas fa-shield-alt',
                    action: () => {
                        window.open('/privacy-policy', '_blank');
                    }
                }
            ]
        }
    ];

    if (showChangePassword) {
        return (
            <div className="min-vh-100 pb-5" style={{ background: 'linear-gradient(135deg, var(--light-blue) 0%, var(--white) 100%)' }}>
                <div className="nautical-header">
                    <div className="container">
                        <div className="row align-items-center">
                            <div className="col-auto">
                                <button className="btn btn-outline-light btn-sm" onClick={() => setShowChangePassword(false)}>
                                    <i className="fas fa-arrow-left"></i>
                                </button>
                            </div>
                            <div className="col">
                                <h1 className="h5 mb-0">{t.changePassword || "Change Password"}</h1>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="container py-4">
                    <div className="card border-0 shadow-sm">
                        <div className="card-body">
                            <form onSubmit={handleChangePassword}>
                                <div className="mb-3">
                                    <label className="form-label">{t.currentPassword || "Current Password"}</label>
                                    <input
                                        type="password"
                                        className="form-control"
                                        value={passwordData.currentPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="mb-3">
                                    <label className="form-label">{t.newPassword || "New Password"}</label>
                                    <input
                                        type="password"
                                        className="form-control"
                                        value={passwordData.newPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="mb-3">
                                    <label className="form-label">{t.confirmNewPassword || "Confirm New Password"}</label>
                                    <input
                                        type="password"
                                        className="form-control"
                                        value={passwordData.confirmNewPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, confirmNewPassword: e.target.value })}
                                        required
                                    />
                                </div>
                                <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                                    {loading ? "Saving..." : (t.saveChanges || "Save Changes")}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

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
                                <i className="fas fa-cog me-2"></i>
                                {t.settings}
                            </h1>
                            <p className="mb-0 opacity-75 small">Customize your app experience</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container py-4">
                {/* Messages */}
                {error && (
                    <div className="alert alert-danger" role="alert">
                        <i className="fas fa-exclamation-triangle me-2"></i>
                        {error}
                    </div>
                )}

                {success && (
                    <div className="alert alert-success" role="alert">
                        <i className="fas fa-check-circle me-2"></i>
                        {success}
                    </div>
                )}

                {/* User Profile Card */}
                {currentUser && (
                    <div className="card mb-4 border-0 shadow-sm">
                        <div className="card-body">
                            <div className="d-flex align-items-center justify-content-between mb-3">
                                <div className="d-flex align-items-center">
                                    <div
                                        className="user-avatar me-3"
                                        style={{
                                            width: '60px',
                                            height: '60px',
                                            backgroundColor: 'var(--primary-blue)20',
                                            color: 'var(--primary-blue)'
                                        }}
                                    >
                                        {currentUser.full_name?.charAt(0) || currentUser.phone?.charAt(0) || 'U'}
                                    </div>
                                    <div>
                                        <h6 className="mb-1">{currentUser.full_name || 'User'}</h6>
                                        <p className="text-muted small mb-1">{currentUser.phone}</p>
                                        <span className={`badge status-${currentUser.status}`}>
                                            {t[currentUser.status] || currentUser.status}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    className="btn btn-outline-primary btn-sm"
                                    onClick={() => setIsEditingProfile(!isEditingProfile)}
                                >
                                    <i className={`fas ${isEditingProfile ? 'fa-times' : 'fa-edit'}`}></i>
                                </button>
                            </div>

                            {isEditingProfile && (
                                <form onSubmit={handleUpdateProfile} className="mt-3 pt-3 border-top">
                                    <div className="mb-3">
                                        <label className="form-label small text-muted">{t.fullName || "Full Name"}</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            value={editFormData.fullName}
                                            onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label small text-muted">{t.phoneNumber || "Phone Number"}</label>
                                        <input
                                            type="tel"
                                            className="form-control form-control-sm"
                                            value={editFormData.phone}
                                            onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <button type="submit" className="btn btn-primary btn-sm w-100" disabled={loading}>
                                        {loading ? "Saving..." : (t.saveChanges || "Save Changes")}
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                )}

                {/* Settings Sections */}
                {settingsSections.map((section, sectionIndex) => (
                    <div key={sectionIndex} className="card mb-4 border-0 shadow-sm">
                        <div className="card-body">
                            <h6 className="card-title mb-3">
                                <i className={`${section.icon} me-2`}></i>
                                {section.title}
                            </h6>

                            <div className="list-group list-group-flush">
                                {section.items.map((item, itemIndex) => (
                                    <div key={itemIndex} className="list-group-item px-0 py-3">
                                        {item.type === 'toggle' && (
                                            <div className="d-flex justify-content-between align-items-center">
                                                <div>
                                                    <div className="fw-medium">{item.label}</div>
                                                </div>
                                                <div className="language-toggle">
                                                    <button
                                                        className={`language-option ${language === 'en' ? 'active' : ''}`}
                                                        onClick={() => language !== 'en' && item.onChange()}
                                                    >
                                                        EN
                                                    </button>
                                                    <button
                                                        className={`language-option ${language === 'fr' ? 'active' : ''}`}
                                                        onClick={() => language !== 'fr' && item.onChange()}
                                                    >
                                                        FR
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {item.type === 'switch' && (
                                            <div className="d-flex justify-content-between align-items-center">
                                                <div>
                                                    <div className="fw-medium">{item.label}</div>
                                                </div>
                                                <div className="form-check form-switch">
                                                    <input
                                                        className="form-check-input"
                                                        type="checkbox"
                                                        checked={item.value}
                                                        onChange={item.onChange}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {item.type === 'info' && (
                                            <div className="d-flex justify-content-between align-items-center">
                                                <div>
                                                    <div className="fw-medium">{item.label}</div>
                                                </div>
                                                <div>
                                                    {item.badge ? (
                                                        <span className={`badge status-${item.value}`}>
                                                            {t[item.value] || item.value}
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted">{item.value}</span>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {item.type === 'button' && (
                                            <button
                                                className="btn btn-link p-0 text-start w-100 d-flex justify-content-between align-items-center"
                                                onClick={item.action}
                                            >
                                                <div>
                                                    <div className="fw-medium">{item.label}</div>
                                                </div>
                                                <i className={`${item.icon || 'fas fa-chevron-right'} text-muted`}></i>
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ))}

                {/* Logout Button */}
                <div className="card border-0 shadow-sm">
                    <div className="card-body">
                        <button
                            className="btn btn-outline-danger w-100"
                            onClick={handleLogout}
                        >
                            <i className="fas fa-sign-out-alt me-2"></i>
                            {t.logout}
                        </button>
                    </div>
                </div>

                {/* App Info */}
                <div className="text-center mt-4">
                    <p className="text-muted small mb-0">
                        <i className="fas fa-ship me-1"></i>
                        Bateau Mobile v1.0.0
                    </p>
                    <p className="text-muted small">
                        Lake Kivu Ferry Services
                    </p>
                </div>
            </div>
        </div>
    );
};
