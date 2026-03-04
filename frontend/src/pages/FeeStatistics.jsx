import { useEffect, useState } from "react";

function FeeStats() {

    const [tab, setTab] = useState("daily");
    const [stats, setStats] = useState([]);
    const [students, setStudents] = useState([]);
    const [search, setSearch] = useState("");
    const [selectedRegno, setSelectedRegno] = useState(null);

    // Load students
    useEffect(() => {
        fetch("http://127.0.0.1:8000/students")
            .then(res => res.json())
            .then(data => setStudents(data));
    }, []);

    // Search auto filter
    useEffect(() => {

        const delay = setTimeout(() => {

            if (search.trim() === "") {
                setSelectedRegno(null);
                return;
            }

            const found = students.find(s =>
                s.regno.toLowerCase().includes(search.toLowerCase()) ||
                s.name.toLowerCase().includes(search.toLowerCase())
            );

            if (found) {
                setSelectedRegno(found.regno);
            }

        }, 300);

        return () => clearTimeout(delay);

    }, [search, students]);

    // Fetch stats
    useEffect(() => {

        const fetchStats = async () => {

            let url = `http://127.0.0.1:8000/stats/${tab}`;

            if (selectedRegno) {
                url += `?regno=${selectedRegno}`;
            }

            const res = await fetch(url);
            const data = await res.json();

            setStats(data);
        };

        fetchStats();

    }, [tab, selectedRegno]);

    return (
        <div>

            <h2>Fee Statistics</h2>

            <input
                type="text"
                placeholder="Search Student (Name / RegNo)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />

            <div style={{ marginTop: "15px" }}>
                <button onClick={() => setTab("daily")}>Daily</button>
                <button onClick={() => setTab("monthly")}>Monthly</button>
                <button onClick={() => setTab("yearly")}>Yearly</button>
            </div>

            <table border="1" style={{ marginTop: "20px" }}>
                <thead>
                    <tr>
                        <th>
                            {tab === "daily"
                                ? "Date"
                                : tab === "monthly"
                                ? "Month"
                                : "Year"}
                        </th>
                        <th>Total</th>
                    </tr>
                </thead>

                <tbody>
                    {stats.map((row, index) => (
                        <tr key={index}>
                            <td>{row.day || row.month || row.year}</td>
                            <td>₹ {row.total}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

        </div>
    );
}

export default FeeStats;