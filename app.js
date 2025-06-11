const { useState, useEffect } = React;

const App = () => {
    const [currentUser, setCurrentUser] = useState(null);
    const [currentView, setCurrentView] = useState('login');
    const [language, setLanguage] = useState('en');
    const [loading, setLoading] = useState(true);

    // Check for existing session on app load
    useEffect(() => {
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

    const handleLogin = (user) => {
        setCurrentUser(user);
        setCurrentView('home');
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        setCurrentUser(null);
        setCurrentView('login');
    };

    const handleLanguageChange = (newLanguage) => {
        setLanguage(newLanguage);
        localStorage.setItem('language', newLanguage);
    };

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
                return <Login onLogin={handleLogin} onSwitchToRegister={() => setCurrentView('register')} language={language} />;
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
