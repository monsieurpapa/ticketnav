/**
 * The ShipSelection component allows the user to select a ship and departure time for a chosen route.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered ShipSelection component.
 */
const ShipSelection = ({ onNavigate, onBack, language }) => {
    const [schedules, setSchedules] = React.useState([]);
    const [selectedSchedule, setSelectedSchedule] = React.useState(null);
    const [selectedDate, setSelectedDate] = React.useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');
    const [selectedCompany, setSelectedCompany] = React.useState(null);
    const [selectedRoute, setSelectedRoute] = React.useState(null);

    const t = translations[language];

    React.useEffect(() => {
        // Get selected company and route from storage
        const company = JSON.parse(sessionStorage.getItem('selectedCompany') || '{}');
        const route = JSON.parse(sessionStorage.getItem('selectedRoute') || '{}');
        setSelectedCompany(company);
        setSelectedRoute(route);
        
        if (route.id) {
            fetchSchedules(route.id, selectedDate);
        }
    }, [selectedDate]);

    /**
     * Fetches the schedules for a given route and date from the server.
     * @param {number} routeId - The ID of the selected route.
     * @param {string} date - The selected date in 'YYYY-MM-DD' format.
     */
    const fetchSchedules = async (routeId, date) => {
        setLoading(true);
        setError('');
        
        try {
            const response = await api.get(`/schedules?routeId=${routeId}&date=${date}`);
            if (response.data.success) {
                setSchedules(response.data.schedules);
            } else {
                setError(response.data.message || t.failedToLoadSchedules);
            }
        } catch (error) {
            console.error('Error fetching schedules:', error);
            setError(t.failedToLoadSchedules);
        } finally {
            setLoading(false);
        }
    };

    /**
     * Handles the selection of a schedule and stores it in session storage.
     * @param {object} schedule - The selected schedule object.
     */
    const handleScheduleSelect = (schedule) => {
        setSelectedSchedule(schedule);
        // Store selected schedule for next step
        sessionStorage.setItem('selectedSchedule', JSON.stringify(schedule));
    };

    /**
     * Navigates to the booking view if a schedule has been selected.
     */
    const handleContinue = () => {
        if (selectedSchedule) {
            onNavigate('booking');
        }
    };

    /**
     * Formats a time string into a more readable format.
     * @param {string} time - The time string to format (e.g., '08:00:00').
     * @returns {string} The formatted time string (e.g., '08:00 AM').
     */
    const formatTime = (time) => {
        return new Date(`2000-01-01T${time}`).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    };

    /**
     * Generates an array of dates for the next 7 days.
     * @returns {Array<object>} An array of date objects, each with a value, label, and isToday flag.
     */
    const getNextWeekDates = () => {
        const dates = [];
        const today = new Date();
        
        for (let i = 0; i < 7; i++) {
            const date = new Date(today);
            date.setDate(today.getDate() + i);
            dates.push({
                value: date.toISOString().split('T')[0],
                label: date.toLocaleDateString(language, { 
                    weekday: 'short', 
                    month: 'short', 
                    day: 'numeric' 
                }),
                isToday: i === 0
            });
        }
        
        return dates;
    };

    /**
     * Gets a color associated with a ticket class.
     * @param {string} className - The name of the ticket class (e.g., 'normal', 'middle', 'vip').
     * @returns {string} The CSS color value for the ticket class.
     */
    const getTicketClassColor = (className) => {
        const colors = {
            normal: 'var(--success)',
            middle: 'var(--warning)',
            vip: 'var(--danger)'
        };
        return colors[className] || 'var(--gray)';
    };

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
                                <i className="fas fa-ship me-2"></i>
                                {t.availableShips}
                            </h1>
                            <p className="mb-0 opacity-75 small">
                                {selectedRoute && (
                                    <>
                                        {selectedRoute.from_location} → {selectedRoute.to_location} • 
                                    </>
                                )}
                                {t.chooseShipAndTime}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container py-4">
                {/* Date Selection */}
                <div className="card mb-4 border-0 shadow-sm">
                    <div className="card-body">
                        <h6 className="card-title mb-3">
                            <i className="fas fa-calendar me-2"></i>
                            {t.selectDate}
                        </h6>
                        <div className="row g-2">
                            {getNextWeekDates().map((date, index) => (
                                <div key={date.value} className="col">
                                    <button
                                        className={`btn w-100 ${selectedDate === date.value ? 'btn-nautical' : 'btn-outline-secondary'} btn-sm`}
                                        onClick={() => setSelectedDate(date.value)}
                                    >
                                        <div className="text-center">
                                            <small className="d-block">{date.label}</small>
                                            {date.isToday && (
                                                <small className="badge bg-warning text-dark">Today</small>
                                            )}
                                        </div>
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="alert alert-danger" role="alert">
                        <i className="fas fa-exclamation-triangle me-2"></i>
                        {error}
                    </div>
                )}

                {/* Loading */}
                {loading && (
                    <div className="text-center py-5">
                        <div className="spinner-border text-primary mb-3" role="status">
                            <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted">{t.loadingSchedules}</p>
                    </div>
                )}

                {/* Schedules */}
                {!loading && schedules.length === 0 && !error ? (
                    <div className="text-center py-5">
                        <i className="fas fa-ship fa-3x text-muted mb-3"></i>
                        <h5 className="text-muted">{t.noSchedulesAvailable}</h5>
                        <p className="text-muted">
                            {t.noSchedulesAvailable}
                        </p>
                    </div>
                ) : (
                    <div className="row">
                        {schedules.map((schedule, index) => {
                            const isSelected = selectedSchedule?.id === schedule.id;
                            const seatsLeft = schedule.available_seats ?? schedule.capacity ?? 0;
                            const isFull = seatsLeft <= 0;

                            return (
                                <div key={schedule.id} className="col-lg-6 mb-4">
                                    <div
                                        className={`ship-card h-100 ${isSelected ? 'border-primary' : ''} ${isFull ? 'opacity-50' : ''}`}
                                        onClick={() => !isFull && handleScheduleSelect(schedule)}
                                        style={{ cursor: isFull ? 'not-allowed' : 'pointer' }}
                                    >
                                        {/* Ship Header */}
                                        <div className="d-flex align-items-center mb-3">
                                            <div 
                                                className="p-2 rounded-circle me-3"
                                                style={{ 
                                                    backgroundColor: 'var(--primary-blue)20',
                                                    color: 'var(--primary-blue)'
                                                }}
                                            >
                                                <i className="fas fa-ship"></i>
                                            </div>
                                            <div className="flex-grow-1">
                                                <h6 className="mb-0">{schedule.ship_name}</h6>
                                                <small className="text-muted">{schedule.company_name}</small>
                                            </div>
                                            {isSelected && (
                                                <i className="fas fa-check-circle text-primary"></i>
                                            )}
                                        </div>

                                        {/* Schedule Info */}
                                        <div className="row mb-3">
                                            <div className="col-6">
                                                <div className="text-center">
                                                    <i className="fas fa-clock text-success mb-1"></i>
                                                    <div className="small fw-bold">{t.departureTime}</div>
                                                    <div className="h6 text-primary">{formatTime(schedule.departure_time)}</div>
                                                </div>
                                            </div>
                                            <div className="col-6">
                                                <div className="text-center">
                                                    <i className="fas fa-map-marker-alt text-info mb-1"></i>
                                                    <div className="small fw-bold">{t.arrivalTime}</div>
                                                    <div className="h6 text-info">
                                                        {schedule.arrival_time ? formatTime(schedule.arrival_time) : '~4.5h'}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Capacity Info */}
                                        <div className="row mb-3">
                                            <div className="col-6">
                                                <div className="small text-muted">{t.capacity}</div>
                                                <div className="fw-bold">{schedule.capacity || 150} {t.passengers}</div>
                                            </div>
                                            <div className="col-6">
                                                <div className="small text-muted">{t.availableSeats}</div>
                                                <div className={`fw-bold ${isFull ? 'text-danger' : 'text-success'}`}>
                                                    {isFull ? (t.soldOut || 'Sold Out') : seatsLeft}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Ticket Classes */}
                                        <div className="ticket-classes">
                                            <div className="small fw-bold mb-2">{t.selectTicketClass}</div>
                                            <div className="row g-2">
                                                <div className="col-4">
                                                    <div 
                                                        className="text-center p-2 rounded"
                                                        style={{ 
                                                            backgroundColor: getTicketClassColor('normal') + '20',
                                                            border: `1px solid ${getTicketClassColor('normal')}40`
                                                        }}
                                                    >
                                                        <div className="small fw-bold" style={{ color: getTicketClassColor('normal') }}>
                                                            {t.normal}
                                                        </div>
                                                        <div className="small">${schedule.price_normal || 25}</div>
                                                    </div>
                                                </div>
                                                <div className="col-4">
                                                    <div 
                                                        className="text-center p-2 rounded"
                                                        style={{ 
                                                            backgroundColor: getTicketClassColor('middle') + '20',
                                                            border: `1px solid ${getTicketClassColor('middle')}40`
                                                        }}
                                                    >
                                                        <div className="small fw-bold" style={{ color: getTicketClassColor('middle') }}>
                                                            {t.middle}
                                                        </div>
                                                        <div className="small">${schedule.price_middle || 40}</div>
                                                    </div>
                                                </div>
                                                <div className="col-4">
                                                    <div 
                                                        className="text-center p-2 rounded"
                                                        style={{ 
                                                            backgroundColor: getTicketClassColor('vip') + '20',
                                                            border: `1px solid ${getTicketClassColor('vip')}40`
                                                        }}
                                                    >
                                                        <div className="small fw-bold" style={{ color: getTicketClassColor('vip') }}>
                                                            {t.vip}
                                                        </div>
                                                        <div className="small">${schedule.price_vip || 60}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Continue Button */}
                {selectedSchedule && (
                    <div className="text-center mt-4">
                        <button 
                            className="btn btn-nautical btn-lg px-5"
                            onClick={handleContinue}
                        >
                            <i className="fas fa-ticket-alt me-2"></i>
                            {t.selectTicketClass}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
