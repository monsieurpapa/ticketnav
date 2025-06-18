/**
 * The TicketBooking component allows the user to select a ticket class and review their booking details before proceeding to payment.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered TicketBooking component.
 */
const TicketBooking = ({ onNavigate, onBack, language }) => {
    const [selectedClass, setSelectedClass] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [selectedCompany, setSelectedCompany] = React.useState(null);
    const [selectedRoute, setSelectedRoute] = React.useState(null);
    const [selectedSchedule, setSelectedSchedule] = React.useState(null);

    const t = translations[language];

    React.useEffect(() => {
        // Get selections from storage
        const company = JSON.parse(sessionStorage.getItem('selectedCompany') || '{}');
        const route = JSON.parse(sessionStorage.getItem('selectedRoute') || '{}');
        const schedule = JSON.parse(sessionStorage.getItem('selectedSchedule') || '{}');
        
        setSelectedCompany(company);
        setSelectedRoute(route);
        setSelectedSchedule(schedule);
    }, []);

    /**
     * Handles the selection of a ticket class.
     * @param {string} className - The name of the selected ticket class.
     */
    const handleClassSelect = (className) => {
        setSelectedClass(className);
    };

    /**
     * Navigates to the payment view if a ticket class has been selected.
     */
    const handleContinue = () => {
        if (selectedClass && selectedSchedule) {
            // Store selected class for payment
            sessionStorage.setItem('selectedClass', selectedClass);
            onNavigate('payment');
        }
    };

    /**
     * Gets the price for a specific ticket class based on the selected schedule.
     * @param {string} className - The name of the ticket class.
     * @returns {number} The price of the ticket class.
     */
    const getPrice = (className) => {
        if (!selectedSchedule) return 0;
        
        switch (className) {
            case 'normal':
                return selectedSchedule.price_normal || 25;
            case 'middle':
                return selectedSchedule.price_middle || 40;
            case 'vip':
                return selectedSchedule.price_vip || 60;
            default:
                return 0;
        }
    };

    /**
     * Gets the description for a specific ticket class.
     * @param {string} className - The name of the ticket class.
     * @returns {string} The description of the ticket class.
     */
    const getClassDescription = (className) => {
        switch (className) {
            case 'normal':
                return t.normalDesc;
            case 'middle':
                return t.middleDesc;
            case 'vip':
                return t.vipDesc;
            default:
                return '';
        }
    };

    /**
     * Gets an icon for a specific ticket class.
     * @param {string} className - The name of the ticket class.
     * @returns {string} The CSS class for the ticket class icon.
     */
    const getClassIcon = (className) => {
        switch (className) {
            case 'normal':
                return 'fas fa-chair';
            case 'middle':
                return 'fas fa-couch';
            case 'vip':
                return 'fas fa-crown';
            default:
                return 'fas fa-ticket-alt';
        }
    };

    /**
     * Gets a color associated with a ticket class.
     * @param {string} className - The name of the ticket class.
     * @returns {string} The CSS color value for the ticket class.
     */
    const getClassColor = (className) => {
        switch (className) {
            case 'normal':
                return 'var(--success)';
            case 'middle':
                return 'var(--warning)';
            case 'vip':
                return 'var(--danger)';
            default:
                return 'var(--gray)';
        }
    };

    /**
     * Formats a date string into a localized, readable format.
     * @param {string} dateString - The date string to format.
     * @returns {string} The formatted date string.
     */
    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString(language, {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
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

    const ticketClasses = [
        {
            id: 'normal',
            name: t.normal,
            description: t.normalDesc,
            features: [
                'Basic seating',
                'Shared facilities',
                'Standard boarding'
            ]
        },
        {
            id: 'middle',
            name: t.middle,
            description: t.middleDesc,
            features: [
                'Comfortable seating',
                'Reserved area',
                'Priority boarding'
            ]
        },
        {
            id: 'vip',
            name: t.vip,
            description: t.vipDesc,
            features: [
                'Premium seating',
                'Exclusive lounge',
                'First-class boarding',
                'Complimentary refreshments'
            ]
        }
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
                                <i className="fas fa-ticket-alt me-2"></i>
                                {t.bookingDetails}
                            </h1>
                            <p className="mb-0 opacity-75 small">{t.reviewBooking}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container py-4">
                {/* Error Message */}
                {error && (
                    <div className="alert alert-danger" role="alert">
                        <i className="fas fa-exclamation-triangle me-2"></i>
                        {error}
                    </div>
                )}

                {/* Journey Summary */}
                <div className="card mb-4 border-0 shadow-sm">
                    <div className="card-body">
                        <h6 className="card-title">
                            <i className="fas fa-route me-2"></i>
                            {t.journeyDetails}
                        </h6>
                        
                        {selectedRoute && selectedSchedule && (
                            <div className="row">
                                <div className="col-md-6">
                                    <div className="mb-3">
                                        <div className="small text-muted">{t.from}</div>
                                        <div className="fw-bold">{selectedRoute.from_location}</div>
                                    </div>
                                    <div className="mb-3">
                                        <div className="small text-muted">{t.to}</div>
                                        <div className="fw-bold">{selectedRoute.to_location}</div>
                                    </div>
                                </div>
                                <div className="col-md-6">
                                    <div className="mb-3">
                                        <div className="small text-muted">{t.date}</div>
                                        <div className="fw-bold">{formatDate(selectedSchedule.departure_date)}</div>
                                    </div>
                                    <div className="mb-3">
                                        <div className="small text-muted">{t.departureTime}</div>
                                        <div className="fw-bold">{formatTime(selectedSchedule.departure_time)}</div>
                                    </div>
                                </div>
                                <div className="col-12">
                                    <div className="row">
                                        <div className="col-md-6">
                                            <div className="small text-muted">{t.ship}</div>
                                            <div className="fw-bold">{selectedSchedule.ship_name}</div>
                                        </div>
                                        <div className="col-md-6">
                                            <div className="small text-muted">{t.company}</div>
                                            <div className="fw-bold">{selectedSchedule.company_name}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Ticket Class Selection */}
                <div className="card mb-4 border-0 shadow-sm">
                    <div className="card-body">
                        <h6 className="card-title mb-4">
                            <i className="fas fa-star me-2"></i>
                            {t.selectTicketClass}
                        </h6>
                        
                        <div className="row">
                            {ticketClasses.map((ticketClass, index) => {
                                const isSelected = selectedClass === ticketClass.id;
                                const price = getPrice(ticketClass.id);
                                const color = getClassColor(ticketClass.id);
                                
                                return (
                                    <div key={ticketClass.id} className="col-lg-4 mb-3">
                                        <div 
                                            className={`ticket-card h-100 ${ticketClass.id === 'normal' ? 'ticket-normal' : ticketClass.id === 'middle' ? 'ticket-middle' : 'ticket-vip'} ${isSelected ? 'border-primary shadow-lg' : ''}`}
                                            onClick={() => handleClassSelect(ticketClass.id)}
                                            style={{ cursor: 'pointer' }}
                                        >
                                            <div className="text-center mb-3">
                                                <div 
                                                    className="p-3 rounded-circle mb-2 d-inline-flex align-items-center justify-content-center"
                                                    style={{ 
                                                        backgroundColor: color + '20',
                                                        color: color,
                                                        width: '60px',
                                                        height: '60px'
                                                    }}
                                                >
                                                    <i className={`${getClassIcon(ticketClass.id)} fa-lg`}></i>
                                                </div>
                                                <h6 className="mb-1">{ticketClass.name}</h6>
                                                <div className="price-tag mb-2" style={{ backgroundColor: color }}>
                                                    ${price}
                                                </div>
                                            </div>
                                            
                                            <p className="text-center text-muted small mb-3">
                                                {ticketClass.description}
                                            </p>
                                            
                                            <ul className="list-unstyled small">
                                                {ticketClass.features.map((feature, idx) => (
                                                    <li key={idx} className="mb-1">
                                                        <i className="fas fa-check text-success me-2"></i>
                                                        {feature}
                                                    </li>
                                                ))}
                                            </ul>
                                            
                                            {isSelected && (
                                                <div className="text-center mt-3">
                                                    <span className="badge bg-primary">
                                                        <i className="fas fa-check me-1"></i>
                                                        {t.selected}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Booking Summary */}
                {selectedClass && (
                    <div className="card mb-4 border-0 shadow-sm">
                        <div className="card-body">
                            <h6 className="card-title">
                                <i className="fas fa-receipt me-2"></i>
                                {t.bookingDetails}
                            </h6>
                            
                            <div className="row">
                                <div className="col-md-8">
                                    <div className="d-flex justify-content-between py-2 border-bottom">
                                        <span>{t.ticketClass}:</span>
                                        <span className="fw-bold">{ticketClasses.find(tc => tc.id === selectedClass)?.name}</span>
                                    </div>
                                    <div className="d-flex justify-content-between py-2 border-bottom">
                                        <span>{t.route}:</span>
                                        <span className="fw-bold">
                                            {selectedRoute?.from_location} → {selectedRoute?.to_location}
                                        </span>
                                    </div>
                                    <div className="d-flex justify-content-between py-2 border-bottom">
                                        <span>{t.date} & {t.time}:</span>
                                        <span className="fw-bold">
                                            {selectedSchedule && formatDate(selectedSchedule.departure_date)} 
                                            {selectedSchedule && `, ${formatTime(selectedSchedule.departure_time)}`}
                                        </span>
                                    </div>
                                </div>
                                <div className="col-md-4">
                                    <div className="text-center">
                                        <div className="small text-muted">{t.totalPrice}</div>
                                        <div className="h4 text-primary fw-bold">${getPrice(selectedClass)}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Continue Button */}
                {selectedClass && (
                    <div className="text-center">
                        <button 
                            className="btn btn-nautical btn-lg px-5"
                            onClick={handleContinue}
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <div className="spinner-border spinner-border-sm me-2" role="status">
                                        <span className="visually-hidden">Loading...</span>
                                    </div>
                                    {t.processing}
                                </>
                            ) : (
                                <>
                                    <i className="fas fa-credit-card me-2"></i>
                                    {t.proceedToPayment}
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
