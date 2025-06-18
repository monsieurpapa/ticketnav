/**
 * The Home component is the main dashboard for the user after logging in.
 * It displays a greeting, menu options, and announcements.
 * @param {object} props - The component's props.
 * @param {object} props.user - The current user object.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onLogout - A function to handle user logout.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered Home component.
 */
const Home = ({ user, onNavigate, onLogout, language }) => {
    const [announcements, setAnnouncements] = React.useState([]);
    const [loading, setLoading] = React.useState(true);

    const t = translations[language];

    React.useEffect(() => {
        fetchAnnouncements();
    }, []);

    /**
     * Fetches announcements from the server.
     */
    const fetchAnnouncements = async () => {
        try {
            // Since we don't have announcements endpoint yet, we'll create a mock
            setLoading(false);
        } catch (error) {
            console.error('Error fetching announcements:', error);
            setLoading(false);
        }
    };

    /**
     * Gets a greeting message based on the time of day.
     * @returns {string} The greeting message.
     */
    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return t.goodMorning;
        if (hour < 18) return t.goodAfternoon;
        return t.goodEvening;
    };

    const menuItems = [
        {
            icon: 'fas fa-ship',
            title: t.bookTicket,
            description: t.bookTicketDesc,
            action: () => onNavigate('companies'),
            color: 'var(--primary-blue)'
        },
        {
            icon: 'fas fa-history',
            title: t.myTickets,
            description: t.myTicketsDesc,
            action: () => onNavigate('history'),
            color: 'var(--secondary-blue)'
        },
        {
            icon: 'fas fa-qrcode',
            title: t.scanQR,
            description: t.scanQRDesc,
            action: () => onNavigate('qr-scanner'),
            color: 'var(--nautical-accent)'
        },
        {
            icon: 'fas fa-cog',
            title: t.settings,
            description: t.settingsDesc,
            action: () => onNavigate('settings'),
            color: 'var(--gray)'
        }
    ];

    // Add admin menu items
    if (user.role === 'admin' || user.role === 'super_admin') {
        menuItems.push({
            icon: 'fas fa-users-cog',
            title: t.adminPanel,
            description: t.adminPanelDesc,
            action: () => onNavigate(user.role === 'super_admin' ? 'super-admin' : 'admin'),
            color: 'var(--warning)'
        });
    }

    return (
        <div className="min-vh-100 pb-5" style={{ background: 'linear-gradient(135deg, var(--light-blue) 0%, var(--white) 100%)' }}>
            {/* Header */}
            <div className="nautical-header">
                <div className="container">
                    <div className="row align-items-center">
                        <div className="col">
                            <h1 className="h5 mb-1">
                                {getGreeting()}, {user.fullName?.split(' ')[0] || user.phone}!
                            </h1>
                            <p className="mb-0 opacity-75">
                                <i className="fas fa-anchor me-2"></i>
                                {t.welcomeMessage}
                            </p>
                        </div>
                        <div className="col-auto">
                            <div className="dropdown">
                                <button
                                    className="btn btn-outline-light btn-sm dropdown-toggle"
                                    type="button"
                                    data-bs-toggle="dropdown"
                                >
                                    <i className="fas fa-user-circle me-1"></i>
                                </button>
                                <ul className="dropdown-menu dropdown-menu-end">
                                    <li>
                                        <div className="dropdown-header">
                                            <small>{user.phone}</small><br />
                                            <span className={`badge status-${user.status}`}>
                                                {t[user.status] || user.status}
                                            </span>
                                        </div>
                                    </li>
                                    <li><hr className="dropdown-divider" /></li>
                                    <li>
                                        <button className="dropdown-item" onClick={() => onNavigate('settings')}>
                                            <i className="fas fa-cog me-2"></i>
                                            {t.settings}
                                        </button>
                                    </li>
                                    <li>
                                        <button className="dropdown-item text-danger" onClick={onLogout}>
                                            <i className="fas fa-sign-out-alt me-2"></i>
                                            {t.logout}
                                        </button>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container py-4">
                {/* Status Card for Pending Users */}
                {user.status === 'pending' && (
                    <div className="alert alert-warning" role="alert">
                        <div className="d-flex align-items-center">
                            <i className="fas fa-clock me-3 fa-2x"></i>
                            <div>
                                <h6 className="alert-heading mb-1">{t.accountPending}</h6>
                                <p className="mb-0">{t.accountPendingMessage}</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Quick Stats */}
                <div className="row mb-4">
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card text-center border-0 shadow-sm">
                            <div className="card-body">
                                <i className="fas fa-ship fa-2x text-primary mb-2"></i>
                                <h6 className="card-title">{t.activeRoutes}</h6>
                                <h4 className="text-primary">2</h4>
                                <small className="text-muted">Goma ↔ Bukavu</small>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card text-center border-0 shadow-sm">
                            <div className="card-body">
                                <i className="fas fa-building fa-2x text-success mb-2"></i>
                                <h6 className="card-title">{t.companies}</h6>
                                <h4 className="text-success">4</h4>
                                <small className="text-muted">{t.availableNow}</small>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card text-center border-0 shadow-sm">
                            <div className="card-body">
                                <i className="fas fa-clock fa-2x text-info mb-2"></i>
                                <h6 className="card-title">{t.dailyDepartures}</h6>
                                <h4 className="text-info">16</h4>
                                <small className="text-muted">{t.perRoute}</small>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card text-center border-0 shadow-sm">
                            <div className="card-body">
                                <i className="fas fa-users fa-2x text-warning mb-2"></i>
                                <h6 className="card-title">{t.passengers}</h6>
                                <h4 className="text-warning">150+</h4>
                                <small className="text-muted">{t.dailyCapacity}</small>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Menu */}
                <div className="row">
                    {menuItems.map((item, index) => (
                        <div key={index} className="col-sm-6 col-lg-3 mb-3">
                            <div 
                                className="card h-100 border-0 shadow-sm menu-card"
                                onClick={item.action}
                                style={{ cursor: 'pointer', transition: 'all 0.3s ease' }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-5px)';
                                    e.currentTarget.style.boxShadow = '0 8px 25px rgba(0,0,0,0.15)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.1)';
                                }}
                            >
                                <div className="card-body text-center p-4">
                                    <div 
                                        className="mb-3 p-3 rounded-circle d-inline-flex align-items-center justify-content-center"
                                        style={{ 
                                            backgroundColor: item.color + '20',
                                            color: item.color,
                                            width: '60px',
                                            height: '60px'
                                        }}
                                    >
                                        <i className={`${item.icon} fa-lg`}></i>
                                    </div>
                                    <h6 className="card-title mb-2">{item.title}</h6>
                                    <p className="card-text small text-muted">{item.description}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Recent Announcements */}
                <div className="row mt-4">
                    <div className="col-12">
                        <div className="card border-0 shadow-sm">
                            <div className="card-header bg-transparent">
                                <h6 className="mb-0">
                                    <i className="fas fa-bullhorn me-2"></i>
                                    {t.announcements}
                                </h6>
                            </div>
                            <div className="card-body">
                                {loading ? (
                                    <div className="text-center py-3">
                                        <div className="spinner-border text-primary" role="status">
                                            <span className="visually-hidden">Loading...</span>
                                        </div>
                                    </div>
                                ) : announcements.length === 0 ? (
                                    <div className="text-center py-4 text-muted">
                                        <i className="fas fa-info-circle fa-2x mb-2"></i>
                                        <p className="mb-0">{t.noAnnouncements}</p>
                                    </div>
                                ) : (
                                    announcements.map((announcement, index) => (
                                        <div key={index} className="border-bottom pb-3 mb-3 last:border-0 last:pb-0 last:mb-0">
                                            <div className="d-flex justify-content-between align-items-start">
                                                <div className="flex-grow-1">
                                                    <h6 className="mb-1">{announcement.title}</h6>
                                                    <p className="text-muted small mb-1">{announcement.message}</p>
                                                    <small className="text-muted">
                                                        <i className="fas fa-clock me-1"></i>
                                                        {new Date(announcement.created_at).toLocaleDateString()}
                                                    </small>
                                                </div>
                                                <span className={`badge status-${announcement.type}`}>
                                                    {announcement.type}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
