import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

function Dashboard() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalExpenses: 0,
    totalFeesCollected: 0,
    pendingFees: 0,
    unknownPayments: 0
  });

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('loggedInUser'));
    if (!user) {
      window.location.href = '/';
      return;
    }

    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      const res = await fetch('http://localhost:8000/dashboard-stats');
      const data = await res.json();
      setStats(data);
    } catch (error) {
      console.error("Dashboard fetch error:", error);
    }
  };

  return (
    <>
      {/* SUMMARY CARDS */}
      <div className="grid grid-4">

        <div className="card">
          <h4>Total Students</h4>
          <h2>{stats.totalStudents}</h2>
        </div>

        <div className="card">
          <h4>Total Expenses</h4>
          <h2>₹ {stats.totalExpenses}</h2>
        </div>

        <div className="card">
          <h4>Total Fees Collected</h4>
          <h2>₹ {stats.totalFeesCollected}</h2>
        </div>

        <div className="card">
          <h4>Pending Fees</h4>
          <h2 style={{ color: "red" }}>₹ {stats.pendingFees}</h2>
        </div>

      </div>

      {/* SECOND ROW */}
      <div className="grid grid-2" style={{ marginTop: "2rem" }}>

        <div className="card">
          <h3>Unknown Payments</h3>
          <h2>{stats.unknownPayments}</h2>
        </div>

        <div className="card">
          <h3>Quick Actions</h3>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Link to="/students" className="btn btn-primary">Students</Link>
            <Link to="/hostel-expenses" className="btn btn-primary">Expenses</Link>
            <Link to="/fee" className="btn btn-primary">Upload Fees</Link>
          </div>
        </div>

      </div>
    </>
  );
}

export default Dashboard;