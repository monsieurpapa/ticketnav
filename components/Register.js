/**
 * The Register component provides a form for new users to create an account.
 * @param {object} props - The component's props.
 * @param {function} props.onSwitchToLogin - A function to switch to the login view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered Register component.
 */
const Register = ({ onSwitchToLogin, language }) => {
    const [formData, setFormData] = React.useState({
        phone: '',
        email: '',
        fullName: '',
        password: '',
        confirmPassword: ''
    });
    const [idPhoto, setIdPhoto] = React.useState(null);
    const [photoPreview, setPhotoPreview] = React.useState(null);
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');
    const [showResendVerification, setShowResendVerification] = React.useState(false);
    const [registeredEmail, setRegisteredEmail] = React.useState('');

    const t = translations[language];

    /**
     * Handles the form submission for user registration.
     * @param {object} e - The form submission event.
     */
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        // Validate form
        if (formData.password !== formData.confirmPassword) {
            setError(t.passwordsDoNotMatch);
            setLoading(false);
            return;
        }

        if (formData.password.length < 6) {
            setError(t.passwordTooShort);
            setLoading(false);
            return;
        }

        if (!idPhoto) {
            setError(t.idPhotoRequired);
            setLoading(false);
            return;
        }

        try {
            const formDataToSend = new FormData();
            formDataToSend.append('phone', formData.phone);
            formDataToSend.append('email', formData.email);
            formDataToSend.append('fullName', formData.fullName);
            formDataToSend.append('password', formData.password);
            formDataToSend.append('idPhoto', idPhoto);

            const response = await fetch('/api/auth/register', {
                method: 'POST',
                body: formDataToSend
            });

            const data = await response.json();

            if (data.success) {
                setSuccess(data.message);
                setRegisteredEmail(formData.email);
                if (!data.emailSent) {
                    setShowResendVerification(true);
                }
                setTimeout(() => {
                    onSwitchToLogin();
                }, 5000);
            } else {
                setError(data.message || t.registrationFailed);
            }
        } catch (error) {
            console.error('Registration error:', error);
            setError(t.registrationFailed);
        } finally {
            setLoading(false);
        }
    };

    /**
     * Handles the request to resend a verification email for a newly registered user.
     */
    const handleResendVerification = async () => {
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const response = await fetch('/api/auth/resend-verification', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email: registeredEmail })
            });

            const data = await response.json();

            if (data.success) {
                setSuccess(t.emailVerificationSent);
                setShowResendVerification(false);
            } else {
                setError(data.message || t.verificationEmailFailed);
            }
        } catch (error) {
            console.error('Resend verification error:', error);
            setError(t.verificationEmailFailed);
        } finally {
            setLoading(false);
        }
    };

    /**
     * Updates the form data state when the user types in an input field.
     * @param {object} e - The input change event.
     */
    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    /**
     * Handles the selection of an ID photo, validates it, and creates a preview.
     * @param {object} e - The file input change event.
     */
    const handlePhotoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Validate file type
            if (!file.type.startsWith('image/')) {
                setError(t.invalidFileType);
                return;
            }

            // Validate file size (max 5MB)
            if (file.size > 5 * 1024 * 1024) {
                setError(t.fileTooLarge);
                return;
            }

            setIdPhoto(file);
            
            // Create preview
            const reader = new FileReader();
            reader.onload = (e) => {
                setPhotoPreview(e.target.result);
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center py-4" style={{ background: 'linear-gradient(135deg, var(--light-blue) 0%, var(--white) 100%)' }}>
            <div className="container">
                <div className="row justify-content-center">
                    <div className="col-md-8 col-lg-6">
                        <div className="card shadow-lg border-0" style={{ borderRadius: '20px' }}>
                            <div className="card-body p-5">
                                {/* Header */}
                                <div className="text-center mb-4">
                                    <div className="nautical-header p-3 mb-3" style={{ borderRadius: '15px' }}>
                                        <i className="fas fa-user-plus ship-icon fa-2x mb-2"></i>
                                        <h2 className="h4 mb-0 text-white">{t.createAccount}</h2>
                                        <p className="small mb-0 text-white opacity-75">{t.joinBateauMobile}</p>
                                    </div>
                                </div>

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

                                {/* Registration Form */}
                                <form onSubmit={handleSubmit}>
                                    <div className="row">
                                        <div className="col-md-6">
                                            <div className="form-floating mb-3">
                                                <input
                                                    type="text"
                                                    className="form-control"
                                                    id="fullName"
                                                    name="fullName"
                                                    placeholder={t.fullName}
                                                    value={formData.fullName}
                                                    onChange={handleChange}
                                                    required
                                                />
                                                <label htmlFor="fullName">
                                                    <i className="fas fa-user me-2"></i>
                                                    {t.fullName}
                                                </label>
                                            </div>
                                        </div>

                                        <div className="col-md-6">
                                            <div className="form-floating mb-3">
                                                <input
                                                    type="tel"
                                                    className="form-control"
                                                    id="phone"
                                                    name="phone"
                                                    placeholder={t.phoneNumber}
                                                    value={formData.phone}
                                                    onChange={handleChange}
                                                    required
                                                />
                                                <label htmlFor="phone">
                                                    <i className="fas fa-phone me-2"></i>
                                                    {t.phoneNumber}
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Email Field */}
                                    <div className="form-floating mb-3">
                                        <input
                                            type="email"
                                            className="form-control"
                                            id="email"
                                            name="email"
                                            placeholder={t.email}
                                            value={formData.email}
                                            onChange={handleChange}
                                            required
                                        />
                                        <label htmlFor="email">
                                            <i className="fas fa-envelope me-2"></i>
                                            {t.email}
                                        </label>
                                    </div>

                                    <div className="row">
                                        <div className="col-md-6">
                                            <div className="form-floating mb-3">
                                                <input
                                                    type="password"
                                                    className="form-control"
                                                    id="password"
                                                    name="password"
                                                    placeholder={t.password}
                                                    value={formData.password}
                                                    onChange={handleChange}
                                                    required
                                                />
                                                <label htmlFor="password">
                                                    <i className="fas fa-lock me-2"></i>
                                                    {t.password}
                                                </label>
                                            </div>
                                        </div>

                                        <div className="col-md-6">
                                            <div className="form-floating mb-3">
                                                <input
                                                    type="password"
                                                    className="form-control"
                                                    id="confirmPassword"
                                                    name="confirmPassword"
                                                    placeholder={t.confirmPassword}
                                                    value={formData.confirmPassword}
                                                    onChange={handleChange}
                                                    required
                                                />
                                                <label htmlFor="confirmPassword">
                                                    <i className="fas fa-lock me-2"></i>
                                                    {t.confirmPassword}
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* ID Photo Upload */}
                                    <div className="mb-4">
                                        <label className="form-label">
                                            <i className="fas fa-id-card me-2"></i>
                                            {t.idPhoto} <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="file"
                                            className="form-control"
                                            accept="image/*"
                                            onChange={handlePhotoChange}
                                            required
                                        />
                                        <div className="form-text">{t.idPhotoHelp}</div>
                                        
                                        {/* Photo Preview */}
                                        {photoPreview && (
                                            <div className="mt-3 text-center">
                                                <img
                                                    src={photoPreview}
                                                    alt="ID Preview"
                                                    className="img-thumbnail"
                                                    style={{ maxWidth: '200px', maxHeight: '150px' }}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        type="submit"
                                        className="btn btn-nautical w-100 mb-3"
                                        disabled={loading}
                                    >
                                        {loading ? (
                                            <>
                                                <div className="spinner-border spinner-border-sm me-2" role="status">
                                                    <span className="visually-hidden">Loading...</span>
                                                </div>
                                                {t.registering}
                                            </>
                                        ) : (
                                            <>
                                                <i className="fas fa-user-plus me-2"></i>
                                                {t.register}
                                            </>
                                        )}
                                    </button>

                                    {/* Resend Verification Button */}
                                    {showResendVerification && (
                                        <button
                                            type="button"
                                            className="btn btn-outline-primary w-100 mb-3"
                                            onClick={handleResendVerification}
                                            disabled={loading}
                                        >
                                            {loading ? (
                                                <>
                                                    <div className="spinner-border spinner-border-sm me-2" role="status">
                                                        <span className="visually-hidden">Loading...</span>
                                                    </div>
                                                    Sending...
                                                </>
                                            ) : (
                                                <>
                                                    <i className="fas fa-envelope me-2"></i>
                                                    {t.resendVerification}
                                                </>
                                            )}
                                        </button>
                                    )}
                                </form>

                                {/* Login Link */}
                                <div className="text-center">
                                    <p className="text-muted mb-2">{t.alreadyHaveAccount}</p>
                                    <button
                                        type="button"
                                        className="btn btn-outline-nautical"
                                        onClick={onSwitchToLogin}
                                    >
                                        <i className="fas fa-sign-in-alt me-2"></i>
                                        {t.signIn}
                                    </button>
                                </div>

                                {/* Registration Info */}
                                <div className="mt-4 p-3 bg-light rounded">
                                    <small className="text-muted">
                                        <i className="fas fa-info-circle me-2"></i>
                                        {t.registrationInfo}
                                    </small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
