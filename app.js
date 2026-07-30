const { useState, useEffect } = React;

/**
 * The main component of the TicketNavigator application.
 * Manages user authentication, view navigation, and language settings.
 * @returns {JSX.Element} The rendered App component.
 */

const App = () => {
    /**
 * The currently logged-in user.
 * @type {object|null}
 */
    const [currentUser, setCurrentUser] = useState(null);
    /**
 * The current view being displayed to the user.
 * @type {string}
 */
    const [currentView, setCurrentView] = useState('login');
    /**
 * The selected language for the application.
 * @type {string}
 */
    const [language, setLanguage] = useState('en');
    /**
 * Indicates whether the application is in a loading state.
 * @type {boolean}
 */
    const [loading, setLoading] = useState(true);
    /**
     * A message surfaced on the login screen after a Google OAuth redirect.
     * @type {string}
     */
    const [oauthMessage, setOauthMessage] = useState('');

    // Check for existing session on app load
    /**
     * Checks for an existing session and loads the user's language preference when the app loads.
     */
    useEffect(() => {
        // Handle the redirect back from Google OAuth (server.js sends ?token= or ?oauthError=)
        const params = new URLSearchParams(window.location.search);
        const oauthToken = params.get('token');
        const oauthError = params.get('oauthError');

        if (oauthToken) {
            localStorage.setItem('token', oauthToken);
            window.history.replaceState({}, document.title, window.location.pathname);
        } else if (oauthError === 'pending_approval') {
            setOauthMessage('Your account is pending admin approval.');
            window.history.replaceState({}, document.title, window.location.pathname);
        } else if (oauthError) {
            setOauthMessage('Google sign-in failed. Please try again.');
            window.history.replaceState({}, document.title, window.location.pathname);
        }

        const checkSession = async () => {
            try {
                const token = localStorage.getItem('token');
                if (token) {
                    const response = await api.get('/auth/verify');
                    if (response.data.success) {
                        setCurrentUser(response.data.user);
                        setCurrentView('home');
                    } else {
                        localStorage.removeItem('token');
                    }
                }
            } catch (error) {
                localStorage.removeItem('token');
            } finally {
                setLoading(false);
            }
        };

        // Load saved language preference
        const savedLanguage = localStorage.getItem('language') || 'en';
        setLanguage(savedLanguage);

        checkSession();
    }, []);

    /**
     * Handles the user login process.
     * @param {object} user - The user object.
     */
    const handleLogin = (user) => {
        setCurrentUser(user);
        setCurrentView('home');
    };

    /**
     * Handles the user logout process.
     */
    const handleLogout = () => {
        localStorage.removeItem('token');
        setCurrentUser(null);
        setCurrentView('login');
    };

    /**
     * Handles the language change event.
     * @param {string} newLanguage - The new language to set.
     */
    const handleLanguageChange = (newLanguage) => {
        setLanguage(newLanguage);
        localStorage.setItem('language', newLanguage);
    };

    /**
     * Renders the current view based on the application's state.
     * @returns {JSX.Element} The JSX element for the current view.
     */
    const renderCurrentView = () => {
        if (loading) {
            return (
                <div className="d-flex justify-content-center align-items-center vh-100">
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                </div>
            );
        }

        switch (currentView) {
            case 'login':
                return <Login
                    onLogin={handleLogin}
                    onSwitchToRegister={() => setCurrentView('register')}
                    onSwitchToForgotPassword={() => setCurrentView('forgot-password')}
                    oauthMessage={oauthMessage}
                    language={language}
                />;
            case 'forgot-password':
                return <ForgotPassword
                    onSwitchToLogin={() => setCurrentView('login')}
                    language={language}
                />;
            case 'register':
                return <Register onSwitchToLogin={() => setCurrentView('login')} language={language} />;
            case 'home':
                return <Home user={currentUser} onNavigate={setCurrentView} onLogout={handleLogout} language={language} />;
            case 'companies':
                return <CompanyGrid onNavigate={setCurrentView} onBack={() => setCurrentView('home')} language={language} />;
            case 'routes':
                return <RouteSelection onNavigate={setCurrentView} onBack={() => setCurrentView('companies')} language={language} />;
            case 'ships':
                return <ShipSelection onNavigate={setCurrentView} onBack={() => setCurrentView('routes')} language={language} />;
            case 'booking':
                return <TicketBooking onNavigate={setCurrentView} onBack={() => setCurrentView('ships')} language={language} />;
            case 'payment':
                return <Payment onNavigate={setCurrentView} onBack={() => setCurrentView('booking')} language={language} />;
            case 'history':
                return <TicketHistory onNavigate={setCurrentView} onBack={() => setCurrentView('home')} language={language} />;
            case 'qr-ticket':
                return <QRTicket onNavigate={setCurrentView} onBack={() => setCurrentView('history')} language={language} />;
            case 'settings':
                return <Settings
                    onNavigate={setCurrentView}
                    onBack={() => setCurrentView('home')}
                    language={language}
                    onLanguageChange={handleLanguageChange}
                />;
            case 'admin':
                return <AdminDashboard
                    user={currentUser}
                    onNavigate={setCurrentView}
                    onBack={() => setCurrentView('home')}
                    language={language}
                />;
            case 'super-admin':
                return <SuperAdminDashboard
                    user={currentUser}
                    onNavigate={setCurrentView}
                    onBack={() => setCurrentView('home')}
                    language={language}
                />;
            default:
                return <Home user={currentUser} onNavigate={setCurrentView} onLogout={handleLogout} language={language} />;
        }
    };

    return (
        <div className="app">
            {renderCurrentView()}
        </div>
    );
};

// Render the app
ReactDOM.render(<App />, document.getElementById('root'));
