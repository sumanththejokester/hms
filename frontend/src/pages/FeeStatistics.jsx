import { useEffect, useState } from "react";

const PAGE_SIZE = 50;

function FeeStats() {

    const [tab, setTab] = useState("monthly");
    const [data, setData] = useState([]);

    const [search, setSearch] = useState("");
    const [selectedStudents, setSelectedStudents] = useState([]);

    const [students, setStudents] = useState([]);

    const [loading, setLoading] = useState(false);
    const [fromPeriod, setFromPeriod] = useState("");
    const [toPeriod, setToPeriod] = useState("");
    const [showDetails, setShowDetails] = useState(false);
    const [detailsData, setDetailsData] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);

    // ================= LOAD STUDENTS =================

    const loadStudents = async () => {
        const res = await fetch("http://127.0.0.1:8000/students");
        const data = await res.json();
        setStudents(data || []);
    };

    useEffect(() => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        if (tab === "daily") {
            setFromPeriod(prev => prev || `${year}-${month}-01`);
            setToPeriod(prev => prev || `${year}-${month}-${day}`);
        }

        if (tab === "monthly") {
            setFromPeriod(prev => prev || `${year}-01`);
            setToPeriod(prev => prev || `${year}-${month}`);
        }

        if (tab === "yearly") {
            setFromPeriod(prev => prev || `${year - 2}`);
            setToPeriod(prev => prev || `${year}`);
        }

    }, [tab]);

    const loadDetails = async (periodValue) => {

        let url = `http://127.0.0.1:8000/fee-details?type=${tab}`;

        if (selectedStudents.length > 0) {
            const regnos = selectedStudents.map(s => s.regno).join(",");
            url += `&regnos=${regnos}`;
        }

        // ✅ IMPORTANT: convert period → range
        if (tab === "daily") {
            url += `&from_date=${periodValue}&to_date=${periodValue}`;
        }

        if (tab === "monthly") {
            url += `&from_date=${periodValue}-01&to_date=${periodValue}-31`;
        }

        if (tab === "yearly") {
            url += `&from_date=${periodValue}-01-01&to_date=${periodValue}-12-31`;
        }

        const res = await fetch(url);
        const data = await res.json();

        setDetailsData(data);
        setShowDetails(true);
    };

    // ================= LOAD STATS =================

    const loadStats = async () => {

        setLoading(true);

        let url = `http://127.0.0.1:8000/fee-stats?type=${tab}`;

        if (selectedStudents.length > 0) {
            const regnos = selectedStudents.map(s => s.regno).join(",");
            url += `&regnos=${regnos}`;
        }

        // ✅ only send valid ranges
        if (fromPeriod && toPeriod) {
            url += `&from_date=${fromPeriod}&to_date=${toPeriod}`;
        }

        const res = await fetch(url);
        const data = await res.json();

        setData(data || []);
        setLoading(false);
    };

    useEffect(() => {
        loadStudents();
    }, []);

    // useEffect(() => {
    //     setPeriod(getDefaultPeriod(tab));
    // }, [tab]);

    useEffect(() => {
        if (fromPeriod && toPeriod) {
            loadStats();
        }
    }, [tab, selectedStudents, fromPeriod, toPeriod]);

    // ================= SEARCH =================

    const filteredStudents = students.filter(s =>
        (s.regno || "").toLowerCase().includes(search.toLowerCase()) ||
        (s.sname || "").toLowerCase().includes(search.toLowerCase())
    );

    // useEffect(() => {
    //     if (!search) {
    //         setSelectedStudent(null);
    //     }
    // }, [search]);

    useEffect(() => {
        if (fromPeriod && toPeriod && fromPeriod > toPeriod) {
            setToPeriod(fromPeriod);
        }
    }, [fromPeriod, toPeriod]);

    // ================= UI =================
    const splitDate = (val) => {
        if (!val) return ["", "", ""];
        const [y, m, d] = val.split("-");
        return [y, m, d];
    };

    const splitMonth = (val) => {
        if (!val) return ["", ""];
        const [y, m] = val.split("-");
        return [y, m];
    };

    const getYears = () => {
        const current = new Date().getFullYear();
        return Array.from({ length: 100 }, (_, i) => current - i);
    };
    return (

        <div className="students-container">

            {/* SEARCH */}

            <div className="students-toolbar">

                <div style={{ position: "relative" }}>

                    <input
                        className="search-bar"
                        placeholder="Search student (RegNo / Name)..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setShowDropdown(true);
                        }}
                        onFocus={() => setShowDropdown(true)}
                    />

                    {showDropdown && search && (
                        <div className="search-dropdown">

                            {filteredStudents.slice(0, 6).map(s => (

                                <div
                                    key={s.regno}
                                    className="search-item"
                                    onClick={() => {
                                        if (!selectedStudents.find(st => st.regno === s.regno)) {
                                            setSelectedStudents([...selectedStudents, s]);
                                        }
                                        setSearch("");
                                        setShowDropdown(false);
                                    }}
                                >
                                    <strong>{s.sname}</strong>
                                    <span style={{ color: "#777", marginLeft: 6 }}>
                                        ({s.regno})
                                    </span>
                                </div>

                            ))}

                            {filteredStudents.length === 0 && (
                                <div className="search-item empty">No results</div>
                            )}

                        </div>
                    )}

                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>

                    {selectedStudents.length > 0 && (
                        <>
                            <span style={{ fontSize: 14, color: "#555" }}>
                                Showing: <strong>{selectedStudents.length}</strong> students
                            </span>

                            <button
                                className="secondary-btn"
                                onClick={() => setSelectedStudents([])}
                            >
                                Clear
                            </button>
                        </>
                    )}

                </div>

            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {selectedStudents.map(s => (
                    <div className="chip" key={s.regno}>
                        {s.sname}
                        <span onClick={() =>
                            setSelectedStudents(prev => prev.filter(st => st.regno !== s.regno))
                        }>
                            ✕
                        </span>
                    </div>
                ))}
            </div>
            {selectedStudents.length > 0 && <div style={{ height: 20 }}></div>}

            {/* TABS */}

            <div className="students-toolbar">

                <div className="upload-area">

                    <button
                        className="primary-btn"
                        onClick={() => setTab("daily")}
                        style={{ background: tab === "daily" ? "#111" : "#ccc" }}
                    >
                        Daily
                    </button>

                    <button
                        className="primary-btn"
                        onClick={() => setTab("monthly")}
                        style={{ background: tab === "monthly" ? "#111" : "#ccc" }}
                    >
                        Monthly
                    </button>

                    <button
                        className="primary-btn"
                        onClick={() => setTab("yearly")}
                        style={{ background: tab === "yearly" ? "#111" : "#ccc" }}
                    >
                        Yearly
                    </button>

                </div>
            </div>
            <div className="filter-bar">

                {tab === "daily" && (() => {
                    const [y, m, d] = splitDate(fromPeriod);
                    const [ty, tm, td] = splitDate(toPeriod);

                    return (
                        <div className="filter-group">
                            <label>Select Date</label>
                            <div style={{ display: "flex", gap: 20 }}><div style={{
                                border: "1px solid #ccc",
                                padding: 10,
                                borderRadius: 6,
                                minWidth: 250
                            }}>

                                <span style={{ fontSize: 12, color: "#777" }}>FROM</span>
                                <div className="month-year-row">

                                    {/* FROM DAY */}
                                    <select
                                        value={d || ""}
                                        onChange={(e) => {
                                            const day = e.target.value;
                                            const year = y || new Date().getFullYear();
                                            const month = m || "01";
                                            setFromPeriod(`${year}-${month}-${day}`);
                                        }}
                                    >
                                        <option value="">Day</option>
                                        {[...Array(31)].map((_, i) => {
                                            const val = String(i + 1).padStart(2, "0");
                                            return <option key={val} value={val}>{val}</option>;
                                        })}
                                    </select>

                                    {/* FROM MONTH */}
                                    <select
                                        value={m || ""}
                                        onChange={(e) => {
                                            const month = e.target.value;
                                            const year = y || new Date().getFullYear();
                                            const day = d || "01";
                                            setFromPeriod(`${year}-${month}-${day}`);
                                        }}
                                    >
                                        <option value="">Month</option>
                                        {["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map(m => (
                                            <option key={m} value={m}>
                                                {new Date(0, m - 1).toLocaleString('default', { month: 'short' })}
                                            </option>
                                        ))}
                                    </select>

                                    {/* FROM YEAR */}
                                    <select
                                        value={y || ""}
                                        onChange={(e) => {
                                            const year = e.target.value;
                                            const month = m || "01";
                                            const day = d || "01";
                                            setFromPeriod(`${year}-${month}-${day}`);
                                        }}
                                    >
                                        <option value="">Year</option>
                                        {getYears().map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div><div style={{
                                border: "1px solid #ccc",
                                padding: 10,
                                borderRadius: 6,
                                minWidth: 250
                            }}>

                                    <span style={{ fontSize: 12, color: "#777" }}>TO</span>
                                    <div className="month-year-row">

                                        {/* TO DATE */}
                                        <select
                                            value={td || ""}
                                            onChange={(e) => {
                                                const day = e.target.value;
                                                const year = ty || new Date().getFullYear();
                                                const month = tm || "01";
                                                setToPeriod(`${year}-${month}-${day}`);
                                            }}
                                        >
                                            <option value="">To Day</option>
                                            {[...Array(31)].map((_, i) => {
                                                const val = String(i + 1).padStart(2, "0");
                                                return <option key={val} value={val}>{val}</option>;
                                            })}
                                        </select>

                                        <select
                                            value={tm || ""}
                                            onChange={(e) => {
                                                const month = e.target.value;
                                                const year = ty || new Date().getFullYear();
                                                const day = td || "01";
                                                setToPeriod(`${year}-${month}-${day}`);
                                            }}
                                        >
                                            <option value="">To Month</option>
                                            {["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map(m => (
                                                <option key={m} value={m}>
                                                    {new Date(0, m - 1).toLocaleString('default', { month: 'short' })}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            value={ty || ""}
                                            onChange={(e) => {
                                                const year = e.target.value;
                                                const [month, day] = [tm || "01", td || "01"];
                                                setToPeriod(`${year}-${month}-${day}`);
                                            }}
                                        >
                                            <option value="">To Year</option>
                                            {getYears().map(y => (
                                                <option key={y} value={y}>{y}</option>
                                            ))}
                                        </select>

                                    </div>
                                </div>

                            </div>
                        </div>
                    );
                })()}

                {tab === "monthly" && (() => {
                    const [y, m] = splitMonth(fromPeriod);
                    const [ty, tm] = splitMonth(toPeriod);

                    return (
                        <div className="filter-group">
                            <label>Select Month</label>
                            <div style={{ display: "flex", gap: 20 }}>
                                <div style={{
                                    border: "1px solid #ccc",
                                    padding: 10,
                                    borderRadius: 6,
                                    minWidth: 250
                                }}>
                                    <span style={{ fontSize: 12, color: "#777" }}>FROM</span>
                                    <div className="month-year-row">

                                        {/* FROM */}
                                        <select
                                            value={m || ""}
                                            onChange={(e) => {
                                                const month = e.target.value;
                                                const year = y || new Date().getFullYear();
                                                setFromPeriod(`${year}-${month}`);
                                            }}
                                        >
                                            <option value="">Month</option>
                                            {["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map(m => (
                                                <option key={m} value={m}>
                                                    {new Date(0, m - 1).toLocaleString('default', { month: 'short' })}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            value={y || ""}
                                            onChange={(e) => {
                                                const year = e.target.value;
                                                const month = m || "01";
                                                setFromPeriod(`${year}-${month}`);
                                            }}
                                        >
                                            <option value="">Year</option>
                                            {getYears().map(y => (
                                                <option key={y} value={y}>{y}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div style={{
                                    border: "1px solid #ccc",
                                    padding: 10,
                                    borderRadius: 6,
                                    minWidth: 250
                                }}>
                                    <span style={{ fontSize: 12, color: "#777" }}>TO</span>
                                    <div className="month-year-row">
                                        {/* TO */}
                                        <select
                                            value={tm || ""}
                                            onChange={(e) => {
                                                const month = e.target.value;
                                                const year = ty || new Date().getFullYear();
                                                setToPeriod(`${year}-${month}`);
                                            }}
                                        >
                                            <option value="">To Month</option>
                                            {["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map(m => (
                                                <option key={m} value={m}>
                                                    {new Date(0, m - 1).toLocaleString('default', { month: 'short' })}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            value={ty || ""}
                                            onChange={(e) => {
                                                const year = e.target.value;
                                                const month = tm || "01";
                                                setToPeriod(`${year}-${month}`);
                                            }}
                                        >
                                            <option value="">To Year</option>
                                            {getYears().map(y => (
                                                <option key={y} value={y}>{y}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {tab === "yearly" && (
                    <div className="filter-group">
                        <label>Select Year</label>

                        <div style={{ display: "flex", gap: 20 }}>
                            <div style={{
                                border: "1px solid #ccc",
                                padding: 10,
                                borderRadius: 6,
                                minWidth: 250
                            }}>
                                <span style={{ fontSize: 12, color: "#777" }}>FROM</span><div className="month-year-row">

                                    <select
                                        value={fromPeriod || ""}
                                        onChange={(e) => setFromPeriod(e.target.value)}
                                    >
                                        <option value="">From Year</option>
                                        {getYears().map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div></div><div style={{
                                    border: "1px solid #ccc",
                                    padding: 10,
                                    borderRadius: 6,
                                    minWidth: 250
                                }}>
                                <span style={{ fontSize: 12, color: "#777" }}>TO</span>
                                <div className="month-year-row">
                                    <select
                                        value={toPeriod || ""}
                                        onChange={(e) => setToPeriod(e.target.value)}
                                    >
                                        <option value="">To Year</option>
                                        {getYears().map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                        </div>
                    </div>
                )}

                {(fromPeriod || toPeriod) && (
                    <button
                        className="primary-btn"
                        onClick={() => {
                            const now = new Date();
                            const year = now.getFullYear();
                            const month = String(now.getMonth() + 1).padStart(2, "0");
                            const day = String(now.getDate()).padStart(2, "0");

                            if (tab === "daily") {
                                setFromPeriod(`${year}-${month}-01`);
                                setToPeriod(`${year}-${month}-${day}`);
                            }

                            if (tab === "monthly") {
                                setFromPeriod(`${year}-01`);
                                setToPeriod(`${year}-${month}`);
                            }

                            if (tab === "yearly") {
                                setFromPeriod(`${year - 2}`);
                                setToPeriod(`${year}`);
                            }
                        }}
                    >
                        Clear Filter
                    </button>
                )}

            </div>
            <h3 style={{ marginBottom: 10 }}>
                {tab.toUpperCase()} Fee Statistics
            </h3>
            {/* TABLE */}

            <div className="students-table-wrapper">

                {loading && <p><strong>Loading...</strong></p>}

                {!loading && (

                    <table className="students-table">

                        <thead>
                            <tr>
                                <th>{tab.toUpperCase()}</th>
                                <th>Total Amount</th>
                            </tr>
                        </thead>

                        <tbody>

                            {data.map((row, i) => (

                                <tr
                                    key={i}
                                    style={{ cursor: "pointer" }}
                                    onClick={() => loadDetails(row.period)}
                                >
                                    <td>{row.period}</td>
                                    <td>{row.amount}</td>
                                </tr>

                            ))}

                        </tbody>

                    </table>

                )}

            </div>
            {
                showDetails && (
                    <div className="dialog-overlay">

                        <div className="dialog">

                            <h3>Fee Details</h3>

                            <table className="students-table">

                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Reg No</th>
                                        <th>Amount</th>
                                        <th>Type</th>
                                        <th>Mode</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {detailsData.map((d, i) => (
                                        <tr key={i}>
                                            <td>{d.date}</td>
                                            <td>{d.regno}</td>
                                            <td>{d.amount}</td>
                                            <td>{d.type}</td>
                                            <td>{d.mode}</td>
                                        </tr>
                                    ))}
                                </tbody>

                            </table>

                            <div className="dialog-buttons">
                                <button onClick={() => setShowDetails(false)}>Close</button>
                            </div>

                        </div>

                    </div>
                )
            }

        </div>

    );
}

export default FeeStats;