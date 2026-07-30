/**
 * The Payment component handles the payment process for a selected ticket.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered Payment component.
 */
const Payment = ({ onNavigate, onBack, language }) => {
    const [selectedPaymentMethod, setSelectedPaymentMethod] = React.useState('');
    const [paymentNumber, setPaymentNumber] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');
    const [bookingData, setBookingData] = React.useState(null);
    const [waitingForApproval, setWaitingForApproval] = React.useState(false);

    const t = translations[language];

    React.useEffect(() => {
        // Get booking data from storage
        const company = JSON.parse(sessionStorage.getItem('selectedCompany') || '{}');
        const route = JSON.parse(sessionStorage.getItem('selectedRoute') || '{}');
        const schedule = JSON.parse(sessionStorage.getItem('selectedSchedule') || '{}');
        const selectedClass = sessionStorage.getItem('selectedClass') || '';
        
        setBookingData({
            company,
            route,
            schedule,
            ticketClass: selectedClass,
            price: getPrice(selectedClass, schedule)
        });
    }, []);

    /**
     * Gets the price for a ticket based on its class and schedule.
     * @param {string} className - The class of the ticket (e.g., 'normal', 'vip').
     * @param {object} schedule - The schedule object containing price information.
     * @returns {number} The price of the ticket.
     */
    const getPrice = (className, schedule) => {
        if (!schedule) return 0;
        
        switch (className) {
            case 'normal':
                return schedule.price_normal || 25;
            case 'middle':
                return schedule.price_middle || 40;
            case 'vip':
                return schedule.price_vip || 60;
            default:
                return 0;
        }
    };

    const paymentMethods = [
        {
            id: 'airtel',
            name: 'Airtel Money',
            icon: 'fas fa-mobile-alt',
            color: '#FF6B35',
            instructions: t.airtelInstructions
        },
        {
            id: 'm-pesa',
            name: 'M-pesa',
            icon: 'fas fa-money-bill-wave',
            color: '#00A651',
            instructions: t.mpesaInstructions,
            demo: true
        },
        {
            id: 'orange',
            name: 'Orange Money',
            icon: 'fas fa-credit-card',
            color: '#FF7900',
            instructions: t.orangeInstructions,
            demo: true
        }
    ];

    /**
     * Handles the selection of a payment method.
     * @param {string} method - The ID of the selected payment method.
     */
    const handlePaymentMethodSelect = (method) => {
        setSelectedPaymentMethod(method);
        setError('');
    };

    /**
     * Updates the state with the payment phone number entered by the user.
     * @param {object} e - The input change event.
     */
    const handlePaymentNumberChange = (e) => {
        setPaymentNumber(e.target.value);
    };

    /**
     * Validates a phone number to ensure it matches the expected format.
     * @param {string} number - The phone number to validate.
     * @returns {boolean} True if the phone number is valid, false otherwise.
     */
    const validatePaymentNumber = (number) => {
        // Basic validation for Congo phone numbers
        const phoneRegex = /^(\+243|0)[0-9]{9}$/;
        return phoneRegex.test(number.replace(/[\s\-()]/g, ''));
    };

    /**
     * Handles the final payment submission by creating a booking and processing the payment.
     */
    const handlePayment = async () => {
        if (!selectedPaymentMethod) {
            setError(t.selectPaymentMethod);
            return;
        }

        if (!paymentNumber) {
            setError(t.enterPaymentNumber);
            return;
        }

        if (!validatePaymentNumber(paymentNumber)) {
            setError('Please enter a valid phone number');
            return;
        }

        if (!bookingData) {
            setError('Booking data not found');
            return;
        }

        setLoading(true);
        setError('');

        const finalizeSuccess = (booking, schedule) => {
            setSuccess(t.bookingConfirmed);
            sessionStorage.setItem('currentBooking', JSON.stringify({ ...booking, schedule }));
            sessionStorage.removeItem('selectedCompany');
            sessionStorage.removeItem('selectedRoute');
            sessionStorage.removeItem('selectedSchedule');
            sessionStorage.removeItem('selectedClass');
            setTimeout(() => onNavigate('qr-ticket'), 1500);
        };

        // Airtel payments are asynchronous -- the customer approves a prompt on their
        // phone, so we poll our own backend (which itself checks with Airtel) rather
        // than treating the booking API call's return as the payment outcome.
        const pollPaymentStatus = async (bookingId, schedule, booking, attempt = 0) => {
            const maxAttempts = 20; // ~60s at 3s intervals

            try {
                const statusResponse = await api.get(`/bookings/${bookingId}/payment-status`);
                const paymentStatus = statusResponse.data.paymentStatus;

                if (paymentStatus === 'completed') {
                    setWaitingForApproval(false);
                    setLoading(false);
                    finalizeSuccess({ ...booking, payment_status: 'completed' }, schedule);
                    return;
                }

                if (paymentStatus === 'failed') {
                    setWaitingForApproval(false);
                    setLoading(false);
                    setError('Payment was not approved. Please try again.');
                    return;
                }

                if (attempt >= maxAttempts) {
                    setWaitingForApproval(false);
                    setLoading(false);
                    setError("Still waiting for your approval. Check My Tickets shortly — it'll confirm automatically once approved.");
                    return;
                }

                setTimeout(() => pollPaymentStatus(bookingId, schedule, booking, attempt + 1), 3000);
            } catch (err) {
                console.error('Payment status poll error:', err);
                setWaitingForApproval(false);
                setLoading(false);
                setError('Could not confirm payment status. Please check My Tickets.');
            }
        };

        try {
            const bookingPayload = {
                scheduleId: bookingData.schedule.id,
                ticketClass: bookingData.ticketClass,
                paymentMethod: selectedPaymentMethod
            };

            const response = await api.post('/bookings', bookingPayload);

            if (response.data.success) {
                const { booking, schedule } = response.data;

                if (booking.payment_status === 'processing') {
                    setWaitingForApproval(true);
                    pollPaymentStatus(booking.id, schedule, booking);
                } else {
                    setLoading(false);
                    finalizeSuccess(booking, schedule);
                }
            } else {
                setLoading(false);
                setError(response.data.message || t.paymentFailed);
            }
        } catch (error) {
            console.error('Payment error:', error);
            setLoading(false);
            setError(error.response?.data?.message || t.paymentFailed);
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
     * Formats a time string into a readable format.
     * @param {string} time - The time string to format.
     * @returns {string} The formatted time string.
     */
    const formatTime = (time) => {
        return new Date(`2000-01-01T${time}`).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    };

    if (!bookingData) {
        return (
            <div className="min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <div className="spinner-border text-primary mb-3" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <p className="text-muted">Loading booking details...</p>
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
                                <i className="fas fa-credit-card me-2"></i>
                                {t.paymentMethod}
                            </h1>
                            <p className="mb-0 opacity-75 small">{t.selectPaymentMethod}</p>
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

                {/* Booking Summary */}
                <div className="card mb-4 border-0 shadow-sm">
                    <div className="card-body">
                        <h6 className="card-title">
                            <i className="fas fa-receipt me-2"></i>
                            {t.bookingDetails}
                        </h6>
                        
                        <div className="row">
                            <div className="col-md-8">
                                <div className="small text-muted mb-2">
                                    <strong>{bookingData.route.from_location} → {bookingData.route.to_location}</strong>
                                </div>
                                <div className="mb-2">
                                    <i className="fas fa-ship me-2 text-primary"></i>
                                    {bookingData.schedule.ship_name} ({bookingData.schedule.company_name})
                                </div>
                                <div className="mb-2">
                                    <i className="fas fa-calendar me-2 text-info"></i>
                                    {formatDate(bookingData.schedule.departure_date)}
                                </div>
                                <div className="mb-2">
                                    <i className="fas fa-clock me-2 text-success"></i>
                                    {formatTime(bookingData.schedule.departure_time)}
                                </div>
                                <div className="mb-2">
                                    <i className="fas fa-star me-2 text-warning"></i>
                                    {bookingData.ticketClass.charAt(0).toUpperCase() + bookingData.ticketClass.slice(1)} Class
                                </div>
                            </div>
                            <div className="col-md-4">
                                <div className="text-center">
                                    <div className="small text-muted">{t.totalPrice}</div>
                                    <div className="h3 text-primary fw-bold">${bookingData.price}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Payment Method Selection */}
                <div className="card mb-4 border-0 shadow-sm">
                    <div className="card-body">
                        <h6 className="card-title mb-4">
                            <i className="fas fa-mobile-alt me-2"></i>
                            {t.selectPaymentMethod}
                        </h6>
                        
                        <div className="payment-methods">
                            {paymentMethods.map((method) => {
                                const isSelected = selectedPaymentMethod === method.id;
                                
                                return (
                                    <div 
                                        key={method.id}
                                        className={`payment-method ${isSelected ? 'selected' : ''}`}
                                        onClick={() => handlePaymentMethodSelect(method.id)}
                                        style={{ borderColor: isSelected ? method.color : undefined }}
                                    >
                                        <div className="d-flex align-items-center">
                                            <div 
                                                className="p-2 rounded-circle me-3"
                                                style={{ 
                                                    backgroundColor: method.color + '20',
                                                    color: method.color
                                                }}
                                            >
                                                <i className={method.icon}></i>
                                            </div>
                                            <div className="flex-grow-1">
                                                <div className="fw-bold">
                                                    {method.name}
                                                    {method.demo && (
                                                        <span className="badge bg-secondary ms-2" style={{ fontSize: '0.65rem' }}>DEMO</span>
                                                    )}
                                                </div>
                                                <small className="text-muted">
                                                    {method.demo ? 'Simulated -- no real charge' : 'Mobile money payment'}
                                                </small>
                                            </div>
                                            {isSelected && (
                                                <i className="fas fa-check-circle" style={{ color: method.color }}></i>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Payment Number Input */}
                {selectedPaymentMethod && (
                    <div className="card mb-4 border-0 shadow-sm">
                        <div className="card-body">
                            <h6 className="card-title">
                                <i className="fas fa-phone me-2"></i>
                                {t.paymentNumber}
                            </h6>
                            
                            <div className="form-floating mb-3">
                                <input
                                    type="tel"
                                    className="form-control"
                                    id="paymentNumber"
                                    placeholder={t.enterPaymentNumber}
                                    value={paymentNumber}
                                    onChange={handlePaymentNumberChange}
                                />
                                <label htmlFor="paymentNumber">{t.enterPaymentNumber}</label>
                            </div>
                            
                            {/* Payment Instructions */}
                            <div className="alert alert-info">
                                <h6 className="alert-heading">
                                    <i className="fas fa-info-circle me-2"></i>
                                    {t.paymentInstructions}
                                </h6>
                                <p className="mb-0">
                                    {paymentMethods.find(m => m.id === selectedPaymentMethod)?.instructions}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Waiting for phone approval (Airtel only) */}
                {waitingForApproval && (
                    <div className="alert alert-info text-center">
                        <div className="spinner-border spinner-border-sm me-2" role="status">
                            <span className="visually-hidden">Waiting...</span>
                        </div>
                        Check your phone and approve the Airtel Money payment request.
                    </div>
                )}

                {/* Pay Button */}
                {selectedPaymentMethod && paymentNumber && (
                    <div className="text-center">
                        <button
                            className="btn btn-nautical btn-lg px-5"
                            onClick={handlePayment}
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <div className="spinner-border spinner-border-sm me-2" role="status">
                                        <span className="visually-hidden">Loading...</span>
                                    </div>
                                    {waitingForApproval ? 'Waiting for approval...' : t.processing}
                                </>
                            ) : (
                                <>
                                    <i className="fas fa-check me-2"></i>
                                    {t.payNow} - ${bookingData.price}
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
