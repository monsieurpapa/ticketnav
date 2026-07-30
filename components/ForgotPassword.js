/**
 * The ForgotPassword component allows users to request a password reset link.
 * @param {object} props - The component's props.
 * @param {function} props.onSwitchToLogin - A function to switch back to the login view.
 * @param {string} props.language - The current language of the application.
 * @returns {JSX.Element} The rendered ForgotPassword component.
 */
const ForgotPassword = ({ onSwitchToLogin, language }) => {
    const [email, setEmail] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [success, setSuccess] = React.useState('');

    const t = translations[language];

    /**
     * Handles the form submission for requesting a password reset.
     * @param {object} e - The form submission event.
     */
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const response = await api.post('/auth/forgot-password', { email });

            if (response.data.success) {
                setSuccess(t.passwordResetEmailSent || "If an account exists with this email, you will receive a password reset link.");
                setEmail('');
            } else {
                setError(response.data.message || t.errorOccurred || "An error occurred. Please try again.");
            }
        } catch (error) {
            console.error('Forgot password error:', error);
            setError(error.response?.data?.message || t.errorOccurred || "An error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: 'linear-gradient(135deg, var(--light-blue) 0%, var(--white) 100%)' }}>
            <div className="container">
                <div className="row justify-content-center">
                    <div className="col-md-6 col-lg-4">
                        <div className="card shadow-lg border-0" style={{ borderRadius: '20px' }}>
                            <div className="card-body p-5">
                                {/* Header */}
                                <div className="text-center mb-4">
                                    <div className="nautical-header p-3 mb-3" style={{ borderRadius: '15px' }}>
                                        <i className="fas fa-key ship-icon fa-3x mb-2"></i>
                                        <h2 className="h4 mb-0 text-white">{t.forgotPassword || "Forgot Password"}</h2>
                                        <p className="small mb-0 text-white opacity-75">{t.resetPasswordDesc || "Enter your email to reset password"}</p>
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

                                {/* Form */}
                                {!success && (
                                    <form onSubmit={handleSubmit}>
                                        <div className="form-floating mb-4">
                                            <input
                                                type="email"
                                                className="form-control"
                                                id="email"
                                                placeholder={t.email}
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                required
                                            />
                                            <label htmlFor="email">
                                                <i className="fas fa-envelope me-2"></i>
                                                {t.email}
                                            </label>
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
                                                    {t.sending || "Sending..."}
                                                </>
                                            ) : (
                                                <>
                                                    <i className="fas fa-paper-plane me-2"></i>
                                                    {t.sendResetLink || "Send Reset Link"}
                                                </>
                                            )}
                                        </button>
                                    </form>
                                )}

                                {/* Back to Login */}
                                <div className="text-center mt-3">
                                    <button
                                        type="button"
                                        className="btn btn-link text-decoration-none"
                                        onClick={onSwitchToLogin}
                                    >
                                        <i className="fas fa-arrow-left me-2"></i>
                                        {t.backToLogin || "Back to Login"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
