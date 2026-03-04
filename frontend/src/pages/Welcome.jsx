import { Link } from 'react-router-dom';
import './Auth.css';

function Welcome() {
    return (
        <div className="auth-container">
            <div className="auth-card">
                <h1>Welcome to Hostel Management System</h1>
                <p>Manage your hostel operations efficiently.</p>
                <div className="button-group">
                    <Link to="/login" className="auth-btn">Login</Link>
                    <Link to="/register" className="auth-btn">Register</Link>
                </div>
            </div>
        </div>
    );
}

export default Welcome;
