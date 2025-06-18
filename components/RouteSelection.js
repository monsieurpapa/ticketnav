/**
 * The RouteSelection component allows the user to select a travel route.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered RouteSelection component.
 */
const RouteSelection = ({ onNavigate, onBack, language }) => {
    const [routes, setRoutes] = React.useState([]);
    const [selectedRoute, setSelectedRoute] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');
    const [selectedCompany, setSelectedCompany] = React.useState(null);

    const t = translations[language];

    React.useEffect(() => {
        // Get selected company from storage
        const company = JSON.parse(sessionStorage.getItem('selectedCompany') || '{}');
        setSelectedCompany(company);
        fetchRoutes();
    }, []);

    /**
     * Fetches the available routes from the server.
     */
    const fetchRoutes = async () => {
        try {
            const response = await api.get('/routes');
            if (response.data.success) {
                setRoutes(response.data.routes);
            } else {
                setError(response.data.message || t.failedToLoadRoutes);
            }
        } catch (error) {
            console.error('Error fetching routes:', error);
            setError(t.failedToLoadRoutes);
        } finally {
            setLoading(false);
        }
    };

    /**
     * Handles the selection of a route and stores it in session storage.
     * @param {object} route - The selected route object.
     */
    const handleRouteSelect = (route) => {
        setSelectedRoute(route);
        // Store selected route for next step
        sessionStorage.setItem('selectedRoute', JSON.stringify(route));
    };

    /**
     * Navigates to the ship selection view if a route has been selected.
     */
    const handleContinue = () => {
        if (selectedRoute) {
            onNavigate('ships');
        }
    };

    /**
     * Gets an icon representing the direction of the route.
     * @param {string} fromLocation - The starting location of the route.
     * @param {string} toLocation - The destination of the route.
     * @returns {string} The CSS class for the route icon.
     */
    const getRouteIcon = (fromLocation, toLocation) => {
        if (fromLocation === 'Goma' && toLocation === 'Bukavu') {
            return 'fas fa-arrow-right';
        } else if (fromLocation === 'Bukavu' && toLocation === 'Goma') {
            return 'fas fa-arrow-left';
        }
        return 'fas fa-route';
    };

    /**
     * Gets an icon for a specific location.
     * @param {string} location - The name of the location.
     * @returns {string} The CSS class for the location icon.
     */
    const getLocationIcon = (location) => {
        const icons = {
            'Goma': 'fas fa-mountain',
            'Bukavu': 'fas fa-water'
        };
        return icons[location] || 'fas fa-map-marker-alt';
    };

    /**
     * Gets estimated information for a route, such as duration, distance, and price.
     * @param {object} route - The route object.
     * @returns {object} An object with estimated duration, distance, and price.
     */
    const getEstimatedInfo = (route) => {
        return {
            duration: route.estimated_duration_hours || 4.5,
            distance: route.distance_km || 150,
            price: '25-60' // USD range
        };
    };

    if (loading) {
        return (
            <div className="min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <div className="spinner-border text-primary mb-3" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <p className="text-muted">{t.loadingRoutes}</p>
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
                                <i className="fas fa-route me-2"></i>
                                {t.selectRoute}
                            </h1>
                            <p className="mb-0 opacity-75 small">
                                {selectedCompany?.name && (
                                    <>
                                        <i className="fas fa-building me-1"></i>
                                        {selectedCompany.name} • 
                                    </>
                                )}
                                {t.chooseDestination}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container py-4">
                {error && (
                    <div className="alert alert-danger" role="alert">
                        <i className="fas fa-exclamation-triangle me-2"></i>
                        {error}
                    </div>
                )}

                {/* Route Selection */}
                <div className="row justify-content-center">
                    <div className="col-lg-8">
                        {routes.length === 0 && !loading && !error ? (
                            <div className="text-center py-5">
                                <i className="fas fa-route fa-3x text-muted mb-3"></i>
                                <h5 className="text-muted">{t.noRoutesAvailable}</h5>
                                <p className="text-muted">{t.checkBackLater}</p>
                            </div>
                        ) : (
                            <div className="route-selector">
                                {routes.map((route, index) => {
                                    const info = getEstimatedInfo(route);
                                    const isSelected = selectedRoute?.id === route.id;
                                    
                                    return (
                                        <div 
                                            key={route.id} 
                                            className={`route-option ${isSelected ? 'active' : ''} mb-4`}
                                            onClick={() => handleRouteSelect(route)}
                                        >
                                            <div className="row align-items-center">
                                                {/* From Location */}
                                                <div className="col-md-4 text-center mb-3 mb-md-0">
                                                    <div className="d-flex flex-column align-items-center">
                                                        <div 
                                                            className="p-3 rounded-circle mb-2"
                                                            style={{ 
                                                                backgroundColor: 'var(--primary-blue)20',
                                                                color: 'var(--primary-blue)',
                                                                width: '60px',
                                                                height: '60px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center'
                                                            }}
                                                        >
                                                            <i className={`${getLocationIcon(route.from_location)} fa-lg`}></i>
                                                        </div>
                                                        <h6 className="mb-0">{route.from_location}</h6>
                                                        <small className="text-muted">{t.departure}</small>
                                                    </div>
                                                </div>

                                                {/* Route Arrow & Info */}
                                                <div className="col-md-4 text-center mb-3 mb-md-0">
                                                    <div className="d-flex flex-column align-items-center">
                                                        <i className={`${getRouteIcon(route.from_location, route.to_location)} fa-2x text-secondary mb-2`}></i>
                                                        <div className="text-center">
                                                            <small className="text-muted d-block">
                                                                <i className="fas fa-clock me-1"></i>
                                                                {info.duration}h
                                                            </small>
                                                            <small className="text-muted d-block">
                                                                <i className="fas fa-road me-1"></i>
                                                                {info.distance} km
                                                            </small>
                                                            <small className="text-success fw-bold">
                                                                <i className="fas fa-dollar-sign me-1"></i>
                                                                ${info.price}
                                                            </small>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* To Location */}
                                                <div className="col-md-4 text-center">
                                                    <div className="d-flex flex-column align-items-center">
                                                        <div 
                                                            className="p-3 rounded-circle mb-2"
                                                            style={{ 
                                                                backgroundColor: 'var(--secondary-blue)20',
                                                                color: 'var(--secondary-blue)',
                                                                width: '60px',
                                                                height: '60px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center'
                                                            }}
                                                        >
                                                            <i className={`${getLocationIcon(route.to_location)} fa-lg`}></i>
                                                        </div>
                                                        <h6 className="mb-0">{route.to_location}</h6>
                                                        <small className="text-muted">{t.arrival}</small>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Selection Indicator */}
                                            {isSelected && (
                                                <div className="text-center mt-3">
                                                    <span className="badge bg-primary">
                                                        <i className="fas fa-check me-1"></i>
                                                        {t.selected}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Continue Button */}
                        {selectedRoute && (
                            <div className="text-center mt-4">
                                <button 
                                    className="btn btn-nautical btn-lg px-5"
                                    onClick={handleContinue}
                                >
                                    <i className="fas fa-ship me-2"></i>
                                    {t.selectShip}
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Route Information */}
                <div className="row mt-5">
                    <div className="col-12">
                        <div className="card border-0 shadow-sm">
                            <div className="card-body">
                                <h6 className="card-title">
                                    <i className="fas fa-info-circle me-2"></i>
                                    {t.routeInformation}
                                </h6>
                                <div className="row">
                                    <div className="col-md-6 mb-3">
                                        <div className="d-flex align-items-start">
                                            <i className="fas fa-map-marked-alt text-primary me-2 mt-1"></i>
                                            <div>
                                                <small className="fw-bold">{t.scenicRoute}</small>
                                                <br />
                                                <small className="text-muted">{t.scenicRouteDesc}</small>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-md-6 mb-3">
                                        <div className="d-flex align-items-start">
                                            <i className="fas fa-life-ring text-success me-2 mt-1"></i>
                                            <div>
                                                <small className="fw-bold">{t.safetyFirst}</small>
                                                <br />
                                                <small className="text-muted">{t.safetyFirstDesc}</small>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
