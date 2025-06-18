/**
 * The SuperAdminDashboard component provides a comprehensive interface for super administrators to manage the entire system.
 * @param {object} props - The component's props.
 * @param {object} props.user - The current super admin user object.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered SuperAdminDashboard component.
 */


const SuperAdminDashboard = ({ user, onNavigate, onBack, language }) => {
    const [activeTab, setActiveTab] = React.useState('companies');
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');

    // Companies state
    const [companies, setCompanies] = React.useState([]);
    const [newCompany, setNewCompany] = React.useState({ name: '', description: '' });

    // Ships state
    const [ships, setShips] = React.useState([]);
    const [newShip, setNewShip] = React.useState({ companyId: '', name: '', capacity: 150 });

    // Schedules state
    const [schedules, setSchedules] = React.useState([]);
    const [routes, setRoutes] = React.useState([]);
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

    // Announcements state
    const [announcements, setAnnouncements] = React.useState([]);
    const [newAnnouncement, setNewAnnouncement] = React.useState({
        title: '',
        message: '',
        type: 'info',
        targetAudience: 'all'
    });

    const t = translations[language];

    React.useEffect(() => {
        fetchInitialData();
    }, []);

    React.useEffect(() => {
        if (activeTab === 'ships' && companies.length > 0) {
            fetchShips();
        }
        if (activeTab === 'schedules') {
            fetchSchedules();
            fetchRoutes();
        }
    }, [activeTab, companies]);

    /**
     * Fetches the initial data required for the dashboard, starting with companies.
     */
    const fetchInitialData = async () => {
        setLoading(true);
        try {
            await fetchCompanies();
        } catch (error) {
            console.error('Error fetching initial data:', error);
        } finally {
            setLoading(false);
        }
    };

    /**
     * Fetches the list of all companies from the server.
     */
    const fetchCompanies = async () => {
        try {
            const response = await api.get('/companies');
            if (response.data.success) {
                setCompanies(response.data.companies);
            }
        } catch (error) {
            console.error('Error fetching companies:', error);
        }
    };

    /**
     * Fetches the list of all ships from the server, associating them with their respective companies.
     */
    const fetchShips = async () => {
        try {
            // Fetch ships for all companies
            const allShips = [];
            for (const company of companies) {
                const response = await api.get(`/ships/${company.id}`);
                if (response.data.success) {
                    const shipsWithCompany = response.data.ships.map(ship => ({
                        ...ship,
                        company_name: company.name
                    }));
                    allShips.push(...shipsWithCompany);
                }
            }
            setShips(allShips);
        } catch (error) {
            console.error('Error fetching ships:', error);
        }
    };

    /**
     * Fetches the list of all schedules from the server.
     */
    const fetchSchedules = async () => {
        try {
            const response = await api.get('/schedules');
            if (response.data.success) {
                setSchedules(response.data.schedules);
            }
        } catch (error) {
            console.error('Error fetching schedules:', error);
        }
    };

    /**
     * Fetches the list of all routes from the server.
     */
    const fetchRoutes = async () => {
        try {
            const response = await api.get('/routes');
            if (response.data.success) {
                setRoutes(response.data.routes);
            }
        } catch (error) {
            console.error('Error fetching routes:', error);
        }
    };

    // Company management
    /**
     * Handles the form submission to add a new company.
     * @param {object} e - The form submission event.
     */
    const handleAddCompany = async (e) => {
        e.preventDefault();
        if (!newCompany.name.trim()) {
            setError('Company name is required');
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/super-admin/companies', newCompany);
            if (response.data.success) {
                setSuccess('Company added successfully');
                setNewCompany({ name: '', description: '' });
                await fetchCompanies();
            } else {
                setError(response.data.message || 'Failed to add company');
            }
        } catch (error) {
            console.error('Error adding company:', error);
            setError('Failed to add company');
        } finally {
            setLoading(false);
        }
    };

    // Ship management
    /**
     * Handles the form submission to add a new ship.
     * @param {object} e - The form submission event.
     */
    const handleAddShip = async (e) => {
        e.preventDefault();
        if (!newShip.companyId || !newShip.name.trim()) {
            setError('Company and ship name are required');
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/super-admin/ships', newShip);
            if (response.data.success) {
                setSuccess('Ship added successfully');
                setNewShip({ companyId: '', name: '', capacity: 150 });
                await fetchShips();
            } else {
                setError(response.data.message || 'Failed to add ship');
            }
        } catch (error) {
            console.error('Error adding ship:', error);
            setError('Failed to add ship');
        } finally {
            setLoading(false);
        }
    };

    // Schedule management
    /**
     * Handles the form submission to add a new schedule.
     * @param {object} e - The form submission event.
     */
    const handleAddSchedule = async (e) => {
        e.preventDefault();
        if (!newSchedule.shipId || !newSchedule.routeId || !newSchedule.departureTime || !newSchedule.departureDate) {
            setError('Ship, route, departure time and date are required');
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/super-admin/schedules', newSchedule);
            if (response.data.success) {
                setSuccess('Schedule added successfully');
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
                await fetchSchedules();
            } else {
                setError(response.data.message || 'Failed to add schedule');
            }
        } catch (error) {
            console.error('Error adding schedule:', error);
            setError('Failed to add schedule');
        } finally {
            setLoading(false);
        }
    };

    /**
     * Formats a date string into a localized, readable format.
     * @param {string} dateString - The date string to format.
     * @returns {string} The formatted date string.
     */
    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString(language, {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    /**
     * Formats a time string into a localized, readable format.
     * @param {string} time - The time string to format (e.g., '08:00:00').
     * @returns {string} The formatted time string (e.g., '08:00 AM').
     */
    const formatTime = (time) => {
        return new Date(`2000-01-01T${time}`).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    };

    const tabs = [
        { id: 'companies', label: t.companyManagement, icon: 'fas fa-building' },
        { id: 'ships', label: t.shipManagement, icon: 'fas fa-ship' },
        { id: 'schedules', label: t.scheduleManagement, icon: 'fas fa-calendar-alt' },

        { id: 'announcements', label: t.announcements, icon: 'fas fa-bullhorn' }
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
                                <i className="fas fa-crown me-2"></i>
                                Super Admin Panel
                            </h1>
                            <p className="mb-0 opacity-75 small">{t.systemManagement}</p>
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

                {/* System Stats */}
                <div className="row mb-4">
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-building fa-2x text-primary mb-2"></i>
                                <h6 className="card-title">Companies</h6>
                                <h4 className="text-primary">{companies.length}</h4>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-ship fa-2x text-info mb-2"></i>
                                <h6 className="card-title">Ships</h6>
                                <h4 className="text-info">{ships.length}</h4>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-calendar-alt fa-2x text-success mb-2"></i>
                                <h6 className="card-title">Schedules</h6>
                                <h4 className="text-success">{schedules.length}</h4>
                            </div>
                        </div>
                    </div>
                    <div className="col-sm-6 col-lg-3 mb-3">
                        <div className="card border-0 shadow-sm text-center">
                            <div className="card-body">
                                <i className="fas fa-route fa-2x text-warning mb-2"></i>
                                <h6 className="card-title">Routes</h6>
                                <h4 className="text-warning">{routes.length}</h4>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="admin-tabs">
                    <ul className="nav nav-tabs">
                        {tabs.map((tab) => (
                            <li key={tab.id} className="nav-item">
                                <a className={`nav-link ${activeTab === tab.id ? 'active' : ''}`} href="#" onClick={() => setActiveTab(tab.id)}>
                                    <i className={`${tab.icon} me-2`}></i>
                                    {tab.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* Tab Content */}
                <div className="card border-0 shadow-sm">
                    <div className="card-body">
                        {/* Companies Tab */}
                        {activeTab === 'companies' && (
                            <div>
                                <h6 className="card-title mb-4">
                                    <i className="fas fa-building me-2"></i>
                                    {t.companyManagement}
                                </h6>

                                {/* Add Company Form */}
                                <div className="card bg-light mb-4">
                                    <div className="card-body">
                                        <h6 className="card-title">{t.addCompany}</h6>
                                        <form onSubmit={handleAddCompany}>
                                            <div className="row">
                                                <div className="col-md-6">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="text"
                                                            className="form-control"
                                                            id="companyName"
                                                            placeholder={t.companyName}
                                                            value={newCompany.name}
                                                            onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                                                            required
                                                        />
                                                        <label htmlFor="companyName">{t.companyName}</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-6">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="text"
                                                            className="form-control"
                                                            id="companyDescription"
                                                            placeholder="Description"
                                                            value={newCompany.description}
                                                            onChange={(e) => setNewCompany({ ...newCompany, description: e.target.value })}
                                                        />
                                                        <label htmlFor="companyDescription">Description</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <button type="submit" className="btn btn-nautical" disabled={loading}>
                                                <i className="fas fa-plus me-2"></i>
                                                {t.addCompany}
                                            </button>
                                        </form>
                                    </div>
                                </div>

                                {/* Companies List */}
                                <div className="row">
                                    {companies.map((company) => (
                                        <div key={company.id} className="col-md-6 col-lg-4 mb-3">
                                            <div className="card h-100">
                                                <div className="card-body">
                                                    <h6 className="card-title">{company.name}</h6>
                                                    <p className="card-text text-muted small">
                                                        {company.description || 'No description'}
                                                    </p>
                                                    <small className="text-muted">
                                                        <i className="fas fa-calendar me-1"></i>
                                                        Added: {formatDate(company.created_at)}
                                                    </small>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Ships Tab */}
                        {activeTab === 'ships' && (
                            <div>
                                <h6 className="card-title mb-4">
                                    <i className="fas fa-ship me-2"></i>
                                    {t.shipManagement}
                                </h6>

                                {/* Add Ship Form */}
                                <div className="card bg-light mb-4">
                                    <div className="card-body">
                                        <h6 className="card-title">{t.addShip}</h6>
                                        <form onSubmit={handleAddShip}>
                                            <div className="row">
                                                <div className="col-md-4">
                                                    <div className="form-floating mb-3">
                                                        <select
                                                            className="form-select"
                                                            id="shipCompany"
                                                            value={newShip.companyId}
                                                            onChange={(e) => setNewShip({ ...newShip, companyId: e.target.value })}
                                                            required
                                                        >
                                                            <option value="">Select Company</option>
                                                            {companies.map((company) => (
                                                                <option key={company.id} value={company.id}>
                                                                    {company.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <label htmlFor="shipCompany">Company</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-4">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="text"
                                                            className="form-control"
                                                            id="shipName"
                                                            placeholder={t.shipName}
                                                            value={newShip.name}
                                                            onChange={(e) => setNewShip({ ...newShip, name: e.target.value })}
                                                            required
                                                        />
                                                        <label htmlFor="shipName">{t.shipName}</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-4">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="number"
                                                            className="form-control"
                                                            id="shipCapacity"
                                                            placeholder={t.shipCapacity}
                                                            value={newShip.capacity}
                                                            onChange={(e) => setNewShip({ ...newShip, capacity: parseInt(e.target.value) })}
                                                            min="50"
                                                            max="500"
                                                        />
                                                        <label htmlFor="shipCapacity">{t.shipCapacity}</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <button type="submit" className="btn btn-nautical" disabled={loading}>
                                                <i className="fas fa-plus me-2"></i>
                                                {t.addShip}
                                            </button>
                                        </form>
                                    </div>
                                </div>

                                {/* Ships List */}
                                <div className="row">
                                    {ships.map((ship) => (
                                        <div key={ship.id} className="col-md-6 col-lg-4 mb-3">
                                            <div className="card h-100">
                                                <div className="card-body">
                                                    <h6 className="card-title">{ship.name}</h6>
                                                    <p className="card-text">
                                                        <small className="text-muted">
                                                            <i className="fas fa-building me-1"></i>
                                                            {ship.company_name}
                                                        </small><br />
                                                        <small className="text-muted">
                                                            <i className="fas fa-users me-1"></i>
                                                            Capacity: {ship.capacity} passengers
                                                        </small><br />
                                                        <small className="text-muted">
                                                            <i className="fas fa-calendar me-1"></i>
                                                            Added: {formatDate(ship.created_at)}
                                                        </small>
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Schedules Tab */}
                        {activeTab === 'schedules' && (
                            <div>
                                <h6 className="card-title mb-4">
                                    <i className="fas fa-calendar-alt me-2"></i>
                                    {t.scheduleManagement}
                                </h6>

                                {/* Add Schedule Form */}
                                <div className="card bg-light mb-4">
                                    <div className="card-body">
                                        <h6 className="card-title">{t.addSchedule}</h6>
                                        <form onSubmit={handleAddSchedule}>
                                            <div className="row">
                                                <div className="col-md-6">
                                                    <div className="form-floating mb-3">
                                                        <select
                                                            className="form-select"
                                                            id="scheduleShip"
                                                            value={newSchedule.shipId}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, shipId: e.target.value })}
                                                            required
                                                        >
                                                            <option value="">Select Ship</option>
                                                            {ships.map((ship) => (
                                                                <option key={ship.id} value={ship.id}>
                                                                    {ship.name} ({ship.company_name})
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <label htmlFor="scheduleShip">Ship</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-6">
                                                    <div className="form-floating mb-3">
                                                        <select
                                                            className="form-select"
                                                            id="scheduleRoute"
                                                            value={newSchedule.routeId}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, routeId: e.target.value })}
                                                            required
                                                        >
                                                            <option value="">Select Route</option>
                                                            {routes.map((route) => (
                                                                <option key={route.id} value={route.id}>
                                                                    {route.from_location} → {route.to_location}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <label htmlFor="scheduleRoute">{t.route}</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="row">
                                                <div className="col-md-3">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="date"
                                                            className="form-control"
                                                            id="scheduleDate"
                                                            value={newSchedule.departureDate}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, departureDate: e.target.value })}
                                                            min={new Date().toISOString().split('T')[0]}
                                                            required
                                                        />
                                                        <label htmlFor="scheduleDate">Departure Date</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-3">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="time"
                                                            className="form-control"
                                                            id="scheduleTime"
                                                            value={newSchedule.departureTime}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, departureTime: e.target.value })}
                                                            required
                                                        />
                                                        <label htmlFor="scheduleTime">Departure Time</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-3">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="time"
                                                            className="form-control"
                                                            id="scheduleArrival"
                                                            value={newSchedule.arrivalTime}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, arrivalTime: e.target.value })}
                                                        />
                                                        <label htmlFor="scheduleArrival">Arrival Time</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="row">
                                                <div className="col-md-4">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="number"
                                                            className="form-control"
                                                            id="priceNormal"
                                                            value={newSchedule.priceNormal}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, priceNormal: parseFloat(e.target.value) })}
                                                            min="0"
                                                            step="0.01"
                                                        />
                                                        <label htmlFor="priceNormal">{t.priceNormal} ($)</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-4">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="number"
                                                            className="form-control"
                                                            id="priceMiddle"
                                                            value={newSchedule.priceMiddle}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, priceMiddle: parseFloat(e.target.value) })}
                                                            min="0"
                                                            step="0.01"
                                                        />
                                                        <label htmlFor="priceMiddle">{t.priceMiddle} ($)</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-4">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="number"
                                                            className="form-control"
                                                            id="priceVip"
                                                            value={newSchedule.priceVip}
                                                            onChange={(e) => setNewSchedule({ ...newSchedule, priceVip: parseFloat(e.target.value) })}
                                                            min="0"
                                                            step="0.01"
                                                        />
                                                        <label htmlFor="priceVip">{t.priceVip} ($)</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <button type="submit" className="btn btn-nautical" disabled={loading}>
                                                <i className="fas fa-plus me-2"></i>
                                                {t.addSchedule}
                                            </button>
                                        </form>
                                    </div>
                                </div>

                                {/* Schedules List */}
                                <div className="table-responsive">
                                    <table className="table table-hover">
                                        <thead>
                                            <tr>
                                                <th>Ship</th>
                                                <th>Route</th>
                                                <th>Date</th>
                                                <th>Departure</th>
                                                <th>Arrival</th>
                                                <th>Prices</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {schedules.map((schedule) => (
                                                <tr key={schedule.id}>
                                                    <td>
                                                        <strong>{schedule.ship_name}</strong><br />
                                                        <small className="text-muted">{schedule.company_name}</small>
                                                    </td>
                                                    <td>
                                                        {schedule.from_location} → {schedule.to_location}
                                                    </td>
                                                    <td>{formatDate(schedule.departure_date)}</td>
                                                    <td>{formatTime(schedule.departure_time)}</td>
                                                    <td>{schedule.arrival_time ? formatTime(schedule.arrival_time) : '---'}</td>
                                                    <td>
                                                        <small>
                                                            N: ${schedule.price_normal} | 
                                                            M: ${schedule.price_middle} | 
                                                            V: ${schedule.price_vip}
                                                        </small>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* Announcements Tab */}
                        {activeTab === 'announcements' && (
                            <div>
                                <h6 className="card-title mb-4">
                                    <i className="fas fa-bullhorn me-2"></i>
                                    {t.announcements}
                                </h6>

                                {/* Add Announcement Form */}
                                <div className="card bg-light mb-4">
                                    <div className="card-body">
                                        <h6 className="card-title">Create Announcement</h6>
                                        <form>
                                            <div className="row">
                                                <div className="col-md-8">
                                                    <div className="form-floating mb-3">
                                                        <input
                                                            type="text"
                                                            className="form-control"
                                                            id="announcementTitle"
                                                            placeholder="Announcement Title"
                                                            value={newAnnouncement.title}
                                                            onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                                                        />
                                                        <label htmlFor="announcementTitle">Title</label>
                                                    </div>
                                                </div>
                                                <div className="col-md-4">
                                                    <div className="form-floating mb-3">
                                                        <select
                                                            className="form-select"
                                                            id="announcementType"
                                                            value={newAnnouncement.type}
                                                            onChange={(e) => setNewAnnouncement({ ...newAnnouncement, type: e.target.value })}
                                                        >
                                                            <option value="info">Info</option>
                                                            <option value="warning">Warning</option>
                                                            <option value="urgent">Urgent</option>
                                                        </select>
                                                        <label htmlFor="announcementType">Type</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="form-floating mb-3">
                                                <textarea
                                                    className="form-control"
                                                    id="announcementMessage"
                                                    placeholder="Announcement message..."
                                                    value={newAnnouncement.message}
                                                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, message: e.target.value })}
                                                    style={{ height: '100px' }}
                                                ></textarea>
                                                <label htmlFor="announcementMessage">Message</label>
                                            </div>
                                            <button type="button" className="btn btn-nautical">
                                                <i className="fas fa-plus me-2"></i>
                                                Create Announcement
                                            </button>
                                        </form>
                                    </div>
                                </div>

                                <div className="text-center py-4">
                                    <i className="fas fa-bullhorn fa-3x text-muted mb-3"></i>
                                    <h5 className="text-muted">No announcements yet</h5>
                                    <p className="text-muted">Create your first announcement above</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
