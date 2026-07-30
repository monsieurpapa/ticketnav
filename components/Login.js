/**
 * The Login component provides a form for users to sign in.
 * @param {object} props - The component's props.
 * @param {function} props.onLogin - A function to handle successful login.
 * @param {function} props.onSwitchToRegister - A function to switch to the registration view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered Login component.
 */
const Login = ({ onLogin, onSwitchToRegister, onSwitchToForgotPassword, oauthMessage, language }) => {
    const [formData, setFormData] = React.useState({
        phone: '',
        password: ''
    });
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [showResendVerification, setShowResendVerification] = React.useState(false);
    const [unverifiedEmail, setUnverifiedEmail] = React.useState('');

    const t = translations[language];

    React.useEffect(() => {
        if (oauthMessage) {
            setError(oauthMessage);
        }
    }, [oauthMessage]);

    /**
     * Handles the form submission for user login.
     * @param {object} e - The form submission event.
     */
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const response = await api.post('/auth/login', formData);

            if (response.data.success) {
                localStorage.setItem('token', response.data.token);
                onLogin(response.data.user);
            } else {
                setError(response.data.message || t.loginFailed);
            }
        } catch (error) {
            console.error('Login error:', error);
            const errorMessage = error.response?.data?.message || t.loginFailed;
            setError(errorMessage);

            // Check if the error is related to email verification
            if (errorMessage.includes('verify your email') || errorMessage.includes('vérifier votre adresse e-mail')) {
                setShowResendVerification(true);
                // Try to extract email from user data if available
                // This is a fallback - in a real app you'd get this from the error response
                setUnverifiedEmail('');
            }
        } finally {
            setLoading(false);
        }
    };

    /**
     * Handles the request to resend a verification email.
     */
    const handleResendVerification = async () => {
        if (!unverifiedEmail) {
            setError(t.pleaseEnterEmail);
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/auth/resend-verification', { email: unverifiedEmail });

            if (response.data.success) {
                setError('');
                setShowResendVerification(false);
                alert(t.emailVerificationSent);
            } else {
                setError(response.data.message || t.verificationEmailFailed);
            }
        } catch (error) {
            console.error('Resend verification error:', error);
            setError(error.response?.data?.message || t.verificationEmailFailed);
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

    return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: 'linear-gradient(135deg, var(--light-blue) 0%, var(--white) 100%)' }}>
            <div className="container">
                <div className="row justify-content-center">
                    <div className="col-md-6 col-lg-4">
                        <div className="card shadow-lg border-0" style={{ borderRadius: '20px' }}>
                            <div className="card-body p-5">
                                {/* Logo/Header */}
                                <div className="text-center mb-4">
                                    <div className="nautical-header p-3 mb-3" style={{ borderRadius: '15px' }}>
                                        <i className="fas fa-ship ship-icon fa-3x mb-2"></i>
                                        <h2 className="h4 mb-0 text-white">Bateau Mobile</h2>
                                        <p className="small mb-0 text-white opacity-75">{t.appSubtitle}</p>
                                    </div>
                                </div>

                                {/* Error Message */}
                                {error && (
                                    <div className="alert alert-danger" role="alert">
                                        <i className="fas fa-exclamation-triangle me-2"></i>
                                        {error}
                                    </div>
                                )}

                                {/* Login Form */}
                                <form onSubmit={handleSubmit}>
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

                                    <div className="form-floating mb-4">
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

                                    <div className="text-end mb-3">
                                        <button
                                            type="button"
                                            className="btn btn-link text-decoration-none p-0"
                                            onClick={() => onSwitchToForgotPassword && onSwitchToForgotPassword()}
                                        >
                                            {t.forgotPassword || "Forgot Password?"}
                                        </button>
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
                                                {t.signingIn}
                                            </>
                                        ) : (
                                            <>
                                                <i className="fas fa-sign-in-alt me-2"></i>
                                                {t.signIn}
                                            </>
                                        )}
                                    </button>
                                </form>

                                {/* Google OAuth */}
                                <div className="d-flex align-items-center my-3">
                                    <hr className="flex-grow-1" />
                                    <span className="px-2 text-muted small">{t.orContinueWith || 'or'}</span>
                                    <hr className="flex-grow-1" />
                                </div>
                                <a
                                    href="/api/auth/google"
                                    className="btn btn-outline-secondary w-100 mb-3"
                                >
                                    <i className="fab fa-google me-2"></i>
                                    {t.signInWithGoogle || 'Sign in with Google'}
                                </a>

                                {/* Email Verification Section */}
                                {showResendVerification && (
                                    <div className="mb-3">
                                        <div className="alert alert-info" role="alert">
                                            <i className="fas fa-envelope me-2"></i>
                                            {t.pleaseVerifyEmail}
                                        </div>
                                        <div className="form-floating mb-3">
                                            <input
                                                type="email"
                                                className="form-control"
                                                id="verificationEmail"
                                                placeholder={t.email}
                                                value={unverifiedEmail}
                                                onChange={(e) => setUnverifiedEmail(e.target.value)}
                                                required
                                            />
                                            <label htmlFor="verificationEmail">
                                                <i className="fas fa-envelope me-2"></i>
                                                {t.email}
                                            </label>
                                        </div>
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
                                                    <i className="fas fa-paper-plane me-2"></i>
                                                    {t.resendVerification}
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}

                                {/* Register Link */}
                                <div className="text-center">
                                    <p className="text-muted mb-2">{t.noAccount}</p>
                                    <button
                                        type="button"
                                        className="btn btn-outline-nautical"
                                        onClick={onSwitchToRegister}
                                    >
                                        <i className="fas fa-user-plus me-2"></i>
                                        {t.createAccount}
                                    </button>
                                </div>

                                {/* Demo Credentials */}
                                <div className="mt-4 p-3 bg-light rounded">
                                    <small className="text-muted">
                                        <strong>{t.demoCredentials}:</strong><br />
                                        Super Admin: 0000000000 / admin123<br />
                                        {t.orRegisterNewAccount}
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
