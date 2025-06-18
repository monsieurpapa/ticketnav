/**
 * The CompanyGrid component displays a grid of shipping companies for the user to select from.
 * @param {object} props - The component's props.
 * @param {function} props.onNavigate - A function to navigate to other views.
 * @param {function} props.onBack - A function to navigate back to the previous view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered CompanyGrid component.
 */
const CompanyGrid = ({ onNavigate, onBack, language }) => {
    const [companies, setCompanies] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState('');

    const t = translations[language];

    React.useEffect(() => {
        fetchCompanies();
    }, []);

    /**
     * Fetches the list of companies from the server.
     */
    const fetchCompanies = async () => {
        try {
            const response = await api.get('/companies');
            if (response.data.success) {
                setCompanies(response.data.companies);
            } else {
                setError(response.data.message || t.failedToLoadCompanies);
            }
        } catch (error) {
            console.error('Error fetching companies:', error);
            setError(t.failedToLoadCompanies);
        } finally {
            setLoading(false);
        }
    };

    /**
     * Handles the selection of a company and navigates to the route selection view.
     * @param {object} company - The selected company object.
     */
    const handleCompanySelect = (company) => {
        // Store selected company for next step
        sessionStorage.setItem('selectedCompany', JSON.stringify(company));
        onNavigate('routes');
    };

    /**
     * Gets the icon for a company based on its name.
     * @param {string} name - The name of the company.
     * @returns {string} The CSS class for the company icon.
     */
    const getCompanyIcon = (name) => {
        const icons = {
            'Emmanuel': 'fas fa-ship',
            'Akonkwa': 'fas fa-anchor',
            'Lake Express': 'fas fa-water',
            'Blue Waters': 'fas fa-waves'
        };
        return icons[name] || 'fas fa-ship';
    };

    /**
     * Gets a color for a company based on its index in the list.
     * @param {number} index - The index of the company.
     * @returns {string} The color code for the company.
     */
    const getCompanyColor = (index) => {
        const colors = [
            'var(--primary-blue)',
            'var(--secondary-blue)',
            'var(--nautical-accent)',
            'var(--success)'
        ];
        return colors[index % colors.length];
    };

    if (loading) {
        return (
            <div className="min-vh-100 d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <div className="spinner-border text-primary mb-3" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <p className="text-muted">{t.loadingCompanies}</p>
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
                                <i className="fas fa-building me-2"></i>
                                {t.selectCompany}
                            </h1>
                            <p className="mb-0 opacity-75 small">{t.chooseShippingCompany}</p>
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

                {companies.length === 0 && !loading && !error ? (
                    <div className="text-center py-5">
                        <i className="fas fa-building fa-3x text-muted mb-3"></i>
                        <h5 className="text-muted">{t.noCompaniesAvailable}</h5>
                        <p className="text-muted">{t.checkBackLater}</p>
                    </div>
                ) : (
                    <div className="row">
                        {companies.map((company, index) => (
                            <div key={company.id} className="col-sm-6 col-lg-4 col-xl-3 mb-4">
                                <div 
                                    className="company-card h-100"
                                    onClick={() => handleCompanySelect(company)}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <div className="text-center">
                                        {/* Company Logo/Icon */}
                                        <div 
                                            className="company-logo mb-3"
                                            style={{ backgroundColor: getCompanyColor(index) + '20' }}
                                        >
                                            <i 
                                                className={`${getCompanyIcon(company.name)} fa-2x`}
                                                style={{ color: getCompanyColor(index) }}
                                            ></i>
                                        </div>

                                        {/* Company Info */}
                                        <h5 className="card-title mb-2">{company.name}</h5>
                                        <p className="text-muted small mb-3">
                                            {company.description || t.reliableService}
                                        </p>

                                        {/* Features */}
                                        <div className="row text-center mb-3">
                                            <div className="col-4">
                                                <div className="small">
                                                    <i className="fas fa-clock text-success mb-1 d-block"></i>
                                                    <small>{t.onTime}</small>
                                                </div>
                                            </div>
                                            <div className="col-4">
                                                <div className="small">
                                                    <i className="fas fa-shield-alt text-primary mb-1 d-block"></i>
                                                    <small>{t.safe}</small>
                                                </div>
                                            </div>
                                            <div className="col-4">
                                                <div className="small">
                                                    <i className="fas fa-star text-warning mb-1 d-block"></i>
                                                    <small>{t.rated}</small>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Action Button */}
                                        <button 
                                            className="btn btn-outline-nautical btn-sm w-100"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleCompanySelect(company);
                                            }}
                                        >
                                            <i className="fas fa-arrow-right me-2"></i>
                                            {t.selectCompany}
                                        </button>
                                    </div>

                                    {/* Active Indicator */}
                                    <div className="position-absolute top-0 end-0 p-2">
                                        <span className="badge bg-success">
                                            <i className="fas fa-circle fa-xs"></i>
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Info Section */}
                <div className="row mt-5">
                    <div className="col-12">
                        <div className="card border-0 shadow-sm">
                            <div className="card-body">
                                <h6 className="card-title">
                                    <i className="fas fa-info-circle me-2"></i>
                                    {t.whyChooseUs}
                                </h6>
                                <div className="row">
                                    <div className="col-md-4 mb-3">
                                        <div className="d-flex align-items-start">
                                            <i className="fas fa-check-circle text-success me-2 mt-1"></i>
                                            <div>
                                                <small className="fw-bold">{t.verifiedCompanies}</small>
                                                <br />
                                                <small className="text-muted">{t.verifiedCompaniesDesc}</small>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-md-4 mb-3">
                                        <div className="d-flex align-items-start">
                                            <i className="fas fa-mobile-alt text-primary me-2 mt-1"></i>
                                            <div>
                                                <small className="fw-bold">{t.mobilePayments}</small>
                                                <br />
                                                <small className="text-muted">{t.mobilePaymentsDesc}</small>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-md-4 mb-3">
                                        <div className="d-flex align-items-start">
                                            <i className="fas fa-qrcode text-info me-2 mt-1"></i>
                                            <div>
                                                <small className="fw-bold">{t.digitalTickets}</small>
                                                <br />
                                                <small className="text-muted">{t.digitalTicketsDesc}</small>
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
