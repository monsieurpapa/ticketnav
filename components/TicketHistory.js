/**
 * The TicketHistory component displays a list of the user's past and upcoming tickets.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered TicketHistory component.
 */
const TicketHistory = ({ onNavigate, onBack, language }) => {
    const [tickets, setTickets] = React.useState([]);
    const [filteredTickets, setFilteredTickets] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');
    const [activeFilter, setActiveFilter] = React.useState('all');
    const [searchTerm, setSearchTerm] = React.useState('');
    const [cancellingId, setCancellingId] = React.useState(null);

    const t = translations[language];

    React.useEffect(() => {
        fetchTickets();
    }, []);

    React.useEffect(() => {
        filterTickets();
    }, [tickets, activeFilter, searchTerm]);

    /**
     * Fetches the user's ticket history from the server.
     */
    const fetchTickets = async () => {
        try {
            const response = await api.get('/bookings');
            if (response.data.success) {
                setTickets(response.data.bookings);
            } else {
                setError(response.data.message || 'Failed to load tickets');
            }
        } catch (error) {
            console.error('Error fetching tickets:', error);
            setError('Failed to load tickets');
        } finally {
            setLoading(false);
        }
    };

    /**
     * Filters and sorts the tickets based on the active filter and search term.
     */
    const filterTickets = () => {
        let filtered = tickets;

        // Filter by status
        if (activeFilter !== 'all') {
            filtered = filtered.filter(ticket => ticket.booking_status === activeFilter);
        }

        // Filter by search term
        if (searchTerm) {
            filtered = filtered.filter(ticket => 
                ticket.booking_reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                ticket.ship_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                ticket.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                ticket.from_location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                ticket.to_location?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        // Sort by date (newest first)
        filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        setFilteredTickets(filtered);
    };

    /**
     * Updates the active filter for the ticket list.
     * @param {string} filter - The new filter to apply (e.g., 'all', 'booked').
     */
    const handleFilterChange = (filter) => {
        setActiveFilter(filter);
    };

    /**
     * Handles the selection of a ticket and navigates to the QR ticket view.
     * @param {object} ticket - The selected ticket object.
     */
    const handleTicketSelect = (ticket) => {
        // Store ticket for QR view
        sessionStorage.setItem('selectedTicket', JSON.stringify(ticket));
        onNavigate('qr-ticket');
    };

    /**
     * Gets a color associated with a booking status.
     * @param {string} status - The booking status (e.g., 'booked', 'completed').
     * @returns {string} The CSS color value for the status.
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

    /**
     * Gets an icon for a given booking status.
     * @param {string} status - The booking status.
     * @returns {string} The CSS class for the status icon.
     */
    const getStatusIcon = (status) => {
        const icons = {
            booked: 'fas fa-clock',
            completed: 'fas fa-check-circle',
            missed: 'fas fa-times-circle',
            cancelled: 'fas fa-ban'
        };
        return icons[status] || 'fas fa-question-circle';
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

    /**
     * Cancels a booking after user confirmation, then refreshes the ticket list.
     * @param {object} ticket - The ticket to cancel.
     */
    const handleCancelBooking = async (ticket) => {
        if (!window.confirm(t.confirmCancelBooking || 'Cancel this booking? This cannot be undone.')) {
            return;
        }

        setCancellingId(ticket.id);
        try {
            const response = await api.put(`/bookings/${ticket.id}/cancel`);
            if (response.data.success) {
                await fetchTickets();
            } else {
                setError(response.data.message || 'Failed to cancel booking');
            }
        } catch (error) {
            console.error('Cancel booking error:', error);
            setError(error.response?.data?.message || 'Failed to cancel booking');
        } finally {
            setCancellingId(null);
        }
    };

    /**
     * Checks if a ticket's departure time is in the future.
     * @param {string} departureDate - The departure date of the ticket.
     * @param {string} departureTime - The departure time of the ticket.
     * @returns {boolean} True if the ticket is for an upcoming trip, false otherwise.
     */
    const isUpcoming = (departureDate, departureTime) => {
        // departureDate arrives as a full ISO timestamp (the DATE column serialized at
        // local midnight); read it back through local-timezone getters rather than
        // slicing the UTC string, or the calendar day comes out off by one.
        const datePart = new Date(departureDate);
        const [hours, minutes] = departureTime.split(':').map(Number);
        const departure = new Date(datePart.getFullYear(), datePart.getMonth(), datePart.getDate(), hours, minutes);
        return departure > new Date();
    };

    const filters = [
        { id: 'all', label: t.all, count: tickets.length },
        { id: 'booked', label: t.booked, count: tickets.filter(t => t.booking_status === 'booked').length },
        { id: 'completed', label: t.completed, count: tickets.filter(t => t.booking_status === 'completed').length },
        { id: 'missed', label: t.missed, count: tickets.filter(t => t.booking_status === 'missed').length },
        { id: 'cancelled', label: t.cancelled, count: tickets.filter(t => t.booking_status === 'cancelled').length }
    ];

    if (loading) {
        return (
            <div className="min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <div className="spinner-border text-primary mb-3" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <p className="text-muted">Loading tickets...</p>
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
                                <i className="fas fa-history me-2"></i>
                                {t.ticketHistory}
                            </h1>
                            <p className="mb-0 opacity-75 small">
                                {filteredTickets.length} {filteredTickets.length === 1 ? 'ticket' : 'tickets'}
                            </p>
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

                {/* Search Bar */}
                <div className="card mb-4 border-0 shadow-sm">
                    <div className="card-body">
                        <div className="form-floating">
                            <input
                                type="text"
                                className="form-control"
                                id="searchInput"
                                placeholder="Search tickets..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <label htmlFor="searchInput">
                                <i className="fas fa-search me-2"></i>
                                Search tickets...
                            </label>
                        </div>
                    </div>
                </div>

                {/* Filter Tabs */}
                <div className="filter-tabs mb-4">
                    {filters.map((filter) => (
                        <button
                            key={filter.id}
                            className={`filter-tab ${activeFilter === filter.id ? 'active' : ''}`}
                            onClick={() => handleFilterChange(filter.id)}
                        >
                            {filter.label} ({filter.count})
                        </button>
                    ))}
                </div>

                {/* Tickets List */}
                {filteredTickets.length === 0 ? (
                    <div className="text-center py-5">
                        <i className="fas fa-ticket-alt fa-3x text-muted mb-3"></i>
                        <h5 className="text-muted">{t.noTicketsFound}</h5>
                        <p className="text-muted">
                            {activeFilter === 'all' ? 'You haven\'t booked any tickets yet.' : `No ${activeFilter} tickets found.`}
                        </p>
                        <button 
                            className="btn btn-nautical mt-3"
                            onClick={() => onNavigate('companies')}
                        >
                            <i className="fas fa-plus me-2"></i>
                            {t.bookTicket}
                        </button>
                    </div>
                ) : (
                    <div className="row">
                        {filteredTickets.map((ticket, index) => {
                            const statusColor = getStatusColor(ticket.booking_status);
                            const upcoming = isUpcoming(ticket.departure_date, ticket.departure_time);
                            
                            return (
                                <div key={ticket.id} className="col-lg-6 mb-4">
                                    <div 
                                        className="ticket-card h-100"
                                        onClick={() => handleTicketSelect(ticket)}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        {/* Ticket Header */}
                                        <div className="d-flex justify-content-between align-items-start mb-3">
                                            <div>
                                                <div className="small text-muted">{t.bookingReference}</div>
                                                <div className="fw-bold">{ticket.booking_reference}</div>
                                            </div>
                                            <div className="text-end">
                                                <span 
                                                    className="status-badge"
                                                    style={{ backgroundColor: statusColor }}
                                                >
                                                    <i className={`${getStatusIcon(ticket.booking_status)} me-1`}></i>
                                                    {t[ticket.booking_status] || ticket.booking_status}
                                                </span>
                                                {upcoming && ticket.booking_status === 'booked' && (
                                                    <div className="small text-success mt-1">
                                                        <i className="fas fa-clock me-1"></i>
                                                        Upcoming
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Route Info */}
                                        <div className="mb-3">
                                            <div className="d-flex align-items-center justify-content-between">
                                                <div className="text-center">
                                                    <div className="fw-bold">{ticket.from_location}</div>
                                                    <small className="text-muted">{t.departure}</small>
                                                </div>
                                                <div className="flex-grow-1 text-center">
                                                    <i className="fas fa-ship text-primary"></i>
                                                </div>
                                                <div className="text-center">
                                                    <div className="fw-bold">{ticket.to_location}</div>
                                                    <small className="text-muted">{t.arrival}</small>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Trip Details */}
                                        <div className="row mb-3">
                                            <div className="col-6">
                                                <div className="small text-muted">{t.ship}</div>
                                                <div className="fw-bold small">{ticket.ship_name}</div>
                                                <div className="small text-muted">{ticket.company_name}</div>
                                            </div>
                                            <div className="col-6">
                                                <div className="small text-muted">{t.date}</div>
                                                <div className="fw-bold small">{formatDate(ticket.departure_date)}</div>
                                                <div className="small text-muted">{formatTime(ticket.departure_time)}</div>
                                            </div>
                                        </div>

                                        {/* Ticket Details */}
                                        <div className="d-flex justify-content-between align-items-center">
                                            <div>
                                                <div className="small text-muted">{t.ticketClass}</div>
                                                <div className="fw-bold">
                                                    {ticket.ticket_class.charAt(0).toUpperCase() + ticket.ticket_class.slice(1)}
                                                </div>
                                            </div>
                                            <div className="text-end">
                                                <div className="small text-muted">{t.price}</div>
                                                <div className="h6 text-primary mb-0">${ticket.price}</div>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="mt-3 d-flex gap-2">
                                            <button 
                                                className="btn btn-outline-nautical btn-sm flex-grow-1"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleTicketSelect(ticket);
                                                }}
                                            >
                                                <i className="fas fa-qrcode me-1"></i>
                                                {t.downloadQR}
                                            </button>
                                            <button
                                                className="btn btn-outline-secondary btn-sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleTicketSelect(ticket);
                                                }}
                                            >
                                                <i className="fas fa-eye me-1"></i>
                                                {t.viewDetails}
                                            </button>
                                            {ticket.booking_status === 'booked' && upcoming && (
                                                <button
                                                    className="btn btn-outline-danger btn-sm"
                                                    disabled={cancellingId === ticket.id}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleCancelBooking(ticket);
                                                    }}
                                                >
                                                    <i className="fas fa-times me-1"></i>
                                                    {cancellingId === ticket.id ? '...' : t.cancel}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};
