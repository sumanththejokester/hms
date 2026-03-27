import { Link, useLocation } from 'react-router-dom';
import './Layout.css';

function DashboardLayout({ pageTitle, children }) {

    const location = useLocation();

    const handleLogout = () => {
        localStorage.removeItem('loggedInUser');
        localStorage.removeItem('token');
        window.location.href = '/';
    };

    const menuItems = [
        { path: '/dashboard', label: 'Dashboard', icon: '📊' },
        { path: '/hostel-expenses', label: 'Hostel Expenses', icon: '💰' },
        { path: '/students', label: 'Students', icon: '🎓' },
        { path: '/student-fees', label: 'Student Fees', icon: '🧾' },
        { path: '/fee', label: 'Fee', icon: '💳' },
        { path: '/fee-stats', label: 'Fee Stats', icon: '📈' }, // ✅ ADD THIS
    ];

    return (
        <div className="dashboard-layout">

            {/* Sidebar */}
            <aside className="sidebar">

                <div className="sidebar-header">
                    <h2>Hostel App</h2>
                </div>

                <nav className="sidebar-nav">

                    {menuItems.map((item) => (

                        <Link
                            key={item.path}
                            to={item.path}
                            className={`sidebar-link ${location.pathname === item.path ? 'active' : ''
                                }`}
                        >
                            <span className="sidebar-icon">{item.icon}</span>
                            <span className="sidebar-text">{item.label}</span>
                        </Link>

                    ))}

                </nav>

            </aside>


            {/* Main Content */}
            <div className="main-content">

                <header className="top-header">

                    <h1 className="page-title">{pageTitle}</h1>

                    <div className="header-actions">
                        <button className="profile-btn" onClick={handleLogout}>
                            👤 Logout
                        </button>
                    </div>

                </header>

                <main className="content-area">
                    {children}
                </main>

            </div>

        </div>
    );
}

export default DashboardLayout;
