/**
 * The QRTicket component displays a digital ticket with a QR code for a booking.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered QRTicket component.
 */
const QRTicket = ({ onNavigate, onBack, language }) => {
    const [ticket, setTicket] = React.useState(null);
    const [qrCodeDataUrl, setQrCodeDataUrl] = React.useState('');
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');

    const t = translations[language];

    React.useEffect(() => {
        loadTicketData();
    }, []);

    /**
     * Loads ticket data from session storage, prepares it, and generates a QR code.
     */
    const loadTicketData = async () => {
        try {
            // Try to get current booking first (from payment success)
            let ticketData = JSON.parse(sessionStorage.getItem('currentBooking') || 'null');
            
            // If no current booking, try selected ticket (from history)
            if (!ticketData) {
                ticketData = JSON.parse(sessionStorage.getItem('selectedTicket') || 'null');
            }

            if (!ticketData) {
                setError('No ticket data found');
                setLoading(false);
                return;
            }

            // Prepare ticket data for QR generation
            const qrTicketData = {
                id: ticketData.id,
                booking_reference: ticketData.booking_reference,
                passenger_name: 'Current User', // We'd get this from user context in real app
                ship_name: ticketData.ship_name || ticketData.schedule?.ship_name,
                company_name: ticketData.company_name || ticketData.schedule?.company_name,
                from_location: ticketData.from_location || ticketData.schedule?.from_location,
                to_location: ticketData.to_location || ticketData.schedule?.to_location,
                departure_date: ticketData.departure_date || ticketData.schedule?.departure_date,
                departure_time: ticketData.departure_time || ticketData.schedule?.departure_time,
                arrival_time: ticketData.arrival_time || ticketData.schedule?.arrival_time,
                ticket_class: ticketData.ticket_class,
                price: ticketData.price,
                booking_status: ticketData.booking_status
            };

            setTicket(qrTicketData);

            // Generate QR code
            const qrDataUrl = await qrCodeUtils.generateTicketQR(qrTicketData);
            setQrCodeDataUrl(qrDataUrl);

        } catch (error) {
            console.error('Error loading ticket data:', error);
            setError('Failed to load ticket data');
        } finally {
            setLoading(false);
        }
    };

    /**
     * Handles the download of the QR code as a PNG image.
     */
    const handleDownloadQR = () => {
        if (qrCodeDataUrl && ticket) {
            qrCodeUtils.downloadQRCode(
                qrCodeDataUrl, 
                `ticket-${ticket.booking_reference}-qr.png`
            );
        }
    };

    /**
     * Handles printing the ticket information along with the QR code.
     */
    const handlePrintTicket = async () => {
        if (qrCodeDataUrl && ticket) {
            try {
                await qrCodeUtils.printTicket(ticket, qrCodeDataUrl);
            } catch (error) {
                console.error('Print error:', error);
                // Fallback to download if print fails
                handleDownloadQR();
            }
        }
    };

    /**
     * Validates the ticket's QR data to check for expiration or prior use.
     * @returns {object|null} A validation object with status and message, or null if no ticket.
     */
    const getTicketValidation = () => {
        if (!ticket) return null;
        return qrCodeUtils.validateTicketQR(ticket);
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

    /**
     * Gets a color based on the ticket's booking status.
     * @param {string} status - The booking status (e.g., 'booked', 'completed').
     * @returns {string} The color code for the status.
     */
    const getStatusColor = (status) => {
        const colors = {
            booked: 'var(--primary-blue)',
            completed: 'var(--success)',
            missed: 'var(--danger)',
            cancelled: 'var(--gray)'
        };
        return colors[status] || 'var(--gray)';
    };

    const validation = getTicketValidation();

    if (loading) {
        return (
            <div className="min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <div className="spinner-border text-primary mb-3" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <p className="text-muted">Generating QR ticket...</p>
                </div>
            </div>
        );
    }

    if (error || !ticket) {
        return (
            <div className="min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center py-5">
                    <i className="fas fa-exclamation-triangle fa-3x text-muted mb-3"></i>
                    <h5 className="text-muted">Ticket Not Found</h5>
                    <p className="text-muted">{error || 'Unable to load ticket data'}</p>
                    <button 
                        className="btn btn-nautical mt-3"
                        onClick={() => onNavigate('history')}
                    >
                        <i className="fas fa-arrow-left me-2"></i>
                        Back to History
                    </button>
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
                                <i className="fas fa-qrcode me-2"></i>
                                {t.qrTicket}
                            </h1>
                            <p className="mb-0 opacity-75 small">{ticket.booking_reference}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container py-4">
                {/* Validation Status */}
                {validation && (
                    <div className={`alert ${validation.valid ? 'alert-success' : 'alert-warning'} mb-4`} role="alert">
                        <div className="d-flex align-items-center">
                            <i className={`fas ${validation.valid ? 'fa-check-circle' : 'fa-exclamation-triangle'} me-2 fa-lg`}></i>
                            <div>
                                <strong>{validation.valid ? t.ticketValid : validation.reason === 'expired' ? t.ticketExpired : validation.reason === 'used' ? t.ticketUsed : 'Invalid Ticket'}</strong>
                                <div className="small">{validation.message}</div>
                            </div>
                        </div>
                    </div>
                )}

                {/* QR Code Card */}
                <div className="qr-container">
                    <div className="text-center mb-4">
                        <h4 className="text-primary">
                            <i className="fas fa-ship me-2"></i>
                            Bateau Mobile
                        </h4>
                        <p className="text-muted mb-0">Digital Ticket</p>
                    </div>

                    {/* QR Code */}
                    <div className="qr-code">
                        {qrCodeDataUrl ? (
                            <img 
                                src={qrCodeDataUrl} 
                                alt="QR Code" 
                                style={{ width: '250px', height: '250px' }}
                            />
                        ) : (
                            <div className="d-flex align-items-center justify-content-center" style={{ width: '250px', height: '250px', backgroundColor: '#f8f9fa' }}>
                                <div className="spinner-border text-primary" role="status">
                                    <span className="visually-hidden">Loading...</span>
                                </div>
                            </div>
                        )}
                    </div>

                    <p className="text-center text-muted mt-3 mb-4">
                        <i className="fas fa-info-circle me-1"></i>
                        {t.scanInstructions}
                    </p>

                    {/* Ticket Information */}
                    <div className="card border-0 bg-light">
                        <div className="card-body">
                            <h6 className="card-title mb-3">
                                <i className="fas fa-info-circle me-2"></i>
                                {t.ticketInfo}
                            </h6>
                            
                            <div className="row g-3">
                                <div className="col-12">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Reference:</span>
                                        <span className="fw-bold">{ticket.booking_reference}</span>
                                    </div>
                                </div>
                                
                                <div className="col-12">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Route:</span>
                                        <span className="fw-bold">{ticket.from_location} → {ticket.to_location}</span>
                                    </div>
                                </div>
                                
                                <div className="col-6">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Ship:</span>
                                        <span className="fw-bold small">{ticket.ship_name}</span>
                                    </div>
                                </div>
                                
                                <div className="col-6">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Company:</span>
                                        <span className="fw-bold small">{ticket.company_name}</span>
                                    </div>
                                </div>
                                
                                <div className="col-6">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Date:</span>
                                        <span className="fw-bold small">{formatDate(ticket.departure_date)}</span>
                                    </div>
                                </div>
                                
                                <div className="col-6">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Time:</span>
                                        <span className="fw-bold small">{formatTime(ticket.departure_time)}</span>
                                    </div>
                                </div>
                                
                                <div className="col-6">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Class:</span>
                                        <span className="fw-bold">{ticket.ticket_class.charAt(0).toUpperCase() + ticket.ticket_class.slice(1)}</span>
                                    </div>
                                </div>
                                
                                <div className="col-6">
                                    <div className="d-flex justify-content-between py-1 border-bottom">
                                        <span className="text-muted">Price:</span>
                                        <span className="fw-bold text-primary">${ticket.price}</span>
                                    </div>
                                </div>
                                
                                <div className="col-12">
                                    <div className="d-flex justify-content-between py-1">
                                        <span className="text-muted">Status:</span>
                                        <span 
                                            className="badge"
                                            style={{ backgroundColor: getStatusColor(ticket.booking_status) }}
                                        >
                                            {t[ticket.booking_status] || ticket.booking_status}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="row g-2 mt-4">
                        <div className="col-6">
                            <button 
                                className="btn btn-outline-nautical w-100"
                                onClick={handleDownloadQR}
                                disabled={!qrCodeDataUrl}
                            >
                                <i className="fas fa-download me-2"></i>
                                {t.downloadTicket}
                            </button>
                        </div>
                        <div className="col-6">
                            <button 
                                className="btn btn-nautical w-100"
                                onClick={handlePrintTicket}
                                disabled={!qrCodeDataUrl}
                            >
                                <i className="fas fa-print me-2"></i>
                                Print Ticket
                            </button>
                        </div>
                    </div>

                    {/* Important Notes */}
                    <div className="mt-4 p-3 bg-light rounded">
                        <h6 className="small fw-bold mb-2">
                            <i className="fas fa-exclamation-circle me-1"></i>
                            Important Notes:
                        </h6>
                        <ul className="small text-muted mb-0 ps-3">
                            <li>Please arrive 30 minutes before departure</li>
                            <li>Valid ID required for boarding</li>
                            <li>Keep this QR code safe and accessible</li>
                            <li>Show this code to the boarding staff</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};
