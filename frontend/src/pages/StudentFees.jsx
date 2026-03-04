import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Students.css";

const PAGE_SIZE = 50;

function StudentFees() {

    const navigate = useNavigate();

    const [ledgers, setLedgers] = useState([]);
    const [feeStructure, setFeeStructure] = useState({});
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);

    const [editingRow, setEditingRow] = useState(null);

    const [editingFees, setEditingFees] = useState(false);
    const [passwordPopup, setPasswordPopup] = useState(false);
    const [password, setPassword] = useState("");

    const cacheKey = "student_fees_cache";

    // Load Student Fees
    const load = async () => {
        try {

            setLoading(true);

            const res = await fetch("http://127.0.0.1:8000/student-fees");
            const data = await res.json();

            setLedgers(data || []);
            sessionStorage.setItem(cacheKey, JSON.stringify(data || []));

        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // Load Fee Structure
    const loadFeeStructure = async () => {

        try {

            const res = await fetch("http://127.0.0.1:8000/fee-structure");
            const data = await res.json();

            console.log("Fee Structure API:", data); // debug

            setFeeStructure({
                application_fee: Number(data.application_fee || 0),
                admission_fee: Number(data.admission_fee || 0),
                room_rent: Number(data.room_rent || 0),
                establishment_charges: Number(data.establishment_charges || 0),
                caution_deposit: Number(data.caution_deposit || 0),
                mess_advance: Number(data.mess_advance || 0)
            });

        } catch (err) {
            console.error("Fee structure load failed:", err);
        }

    };

    useEffect(() => {

        const saved = sessionStorage.getItem(cacheKey);

        if (saved) {
            setLedgers(JSON.parse(saved));
        } else {
            load();
        }

        loadFeeStructure();

    }, []);

    // Search Filter
    const filteredLedgers = ledgers.filter(l =>
        l.regno?.toLowerCase().includes(search.toLowerCase()) ||
        l.student_name?.toLowerCase().includes(search.toLowerCase())
    );

    const totalRows = filteredLedgers.length;
    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

    const startIndex = (page - 1) * PAGE_SIZE;
    const endIndex = Math.min(startIndex + PAGE_SIZE, totalRows);

    const pageData = filteredLedgers.slice(startIndex, endIndex);

    const startEditing = (id) => setEditingRow(id);
    const stopEditing = () => setEditingRow(null);

    const handleChange = (id, field, value) => {

        setLedgers(prev =>
            prev.map(r => r.id === id ? { ...r, [field]: value } : r)
        );

    };

    const saveRow = async (row) => {

        const payload = {

            application_fee_paid: Number(row.application_fee_paid || 0),
            admission_fee_paid: Number(row.admission_fee_paid || 0),
            room_rent_paid: Number(row.room_rent_paid || 0),
            establishment_charges_paid: Number(row.establishment_charges_paid || 0),
            caution_deposit_paid: Number(row.caution_deposit_paid || 0),
            mess_advance_paid: Number(row.mess_advance_paid || 0)

        };

        try {

            const res = await fetch(`http://127.0.0.1:8000/student-fees/update/${row.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error("Save failed");

            await load();
            stopEditing();

            alert("Saved");

        } catch (err) {

            console.error(err);
            alert("Save failed");

        }

    };

    const updateFeeField = (field, value) => {

        setFeeStructure(prev => ({
            ...prev,
            [field]: value
        }));

    };

    const saveFeeStructure = async () => {

        const res = await fetch("http://127.0.0.1:8000/fee-structure/update", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...feeStructure,
                password
            })
        });

        if (res.ok) {

            alert("Updated");

            setPasswordPopup(false);
            setEditingFees(false);
            setPassword("");

        } else {

            alert("Wrong password");

        }

    };

    return (

        <div className="students-container">

            {/* <h2 style={{ marginBottom: 20 }}>Student Fees</h2> */}

            {/* Fee Structure */}

            <div className="fee-structure-box">

                <h3>Fee Structure</h3>

                <table className="students-table">

                    <thead>
                        <tr>
                            <th>Application</th>
                            <th>Admission</th>
                            <th>Room Rent</th>
                            <th>Establishment</th>
                            <th>Caution</th>
                            <th>Mess</th>
                            <th></th>
                        </tr>
                    </thead>

                    <tbody>

                        <tr>

                            <td>

                                {editingFees ?

                                    <input
                                        className="fee-input"
                                        type="number"
                                        value={feeStructure?.application_fee ?? 0}
                                        onChange={(e) => updateFeeField("application_fee", e.target.value)}
                                    />

                                    :

                                    feeStructure?.application_fee ?? 0
                                }

                            </td>

                            <td>

                                {editingFees ?

                                    <input className="fee-input" type="number" value={feeStructure?.admission_fee ?? 0}
                                        onChange={(e) => updateFeeField("admission_fee", e.target.value)}
                                    />

                                    :

                                    feeStructure?.admission_fee ?? 0
                                }

                            </td>

                            <td>

                                {editingFees ?

                                    <input className="fee-input" type="number" value={feeStructure?.room_rent ?? 0}
                                        onChange={(e) => updateFeeField("room_rent", e.target.value)}
                                    />

                                    :

                                    feeStructure?.room_rent ?? 0
                                }

                            </td>

                            <td>

                                {editingFees ?

                                    <input className="fee-input" type="number" value={feeStructure?.establishment_charges ?? 0}
                                        onChange={(e) => updateFeeField("establishment_charges", e.target.value)}
                                    />

                                    :

                                    feeStructure?.establishment_charges ?? 0
                                }

                            </td>

                            <td>

                                {editingFees ?

                                    <input className="fee-input" type="number" value={feeStructure?.caution_deposit ?? 0}
                                        onChange={(e) => updateFeeField("caution_deposit", e.target.value)}
                                    />

                                    :

                                    feeStructure?.caution_deposit ?? 0
                                }

                            </td>

                            <td>

                                {editingFees ?

                                    <input className="fee-input" type="number" value={feeStructure?.mess_advance ?? 0}
                                        onChange={(e) => updateFeeField("mess_advance", e.target.value)}
                                    />

                                    :

                                    feeStructure?.mess_advance ?? 0
                                }

                            </td>

                            <td>

                                {!editingFees &&

                                    <button
                                        onClick={() => setPasswordPopup(true)}
                                    >
                                        Edit
                                    </button>
                                }

                                {editingFees &&

                                    <button
                                        onClick={saveFeeStructure}
                                    >
                                        Save
                                    </button>
                                }

                            </td>

                        </tr>

                    </tbody>

                </table>

            </div>

            {/* Search + Toolbar */}

            <div className="students-toolbar">

                <input
                    className="search-bar"
                    placeholder="Search Reg No / Name"
                    value={search}
                    onChange={(e) => {

                        setSearch(e.target.value);
                        setPage(1);

                    }}
                />

                <div style={{ display: 'flex', gap: 10 }}>

                    <button
                        className="primary-btn"
                        onClick={load}
                    >
                        Refresh
                    </button>

                    <button
                        className="secondary-btn"
                        onClick={() => navigate("/unknown-payments")}
                    >
                        Unknown Payments
                    </button>

                </div>

            </div>

            {/* Student Ledger Table */}

            <div className="students-table-wrapper">

                {loading && <p><strong>Loading...</strong></p>}

                {!loading && (

                    <table className="students-table">

                        <thead>

                            <tr>

                                <th>Reg No</th>
                                <th>Name</th>

                                <th>Application Paid</th>
                                <th>Admission Paid</th>
                                <th>Room Paid</th>
                                <th>Establishment Paid</th>
                                <th>Caution Paid</th>
                                <th>Mess Paid</th>

                                <th>Total Paid</th>

                                <th>Actions</th>

                            </tr>

                        </thead>

                        <tbody>

                            {pageData.map(r => {



                                return (

                                    <tr key={r.id}>

                                        <td>{r.regno}</td>
                                        <td>{r.student_name}</td>


                                        <td>

                                            {editingRow === r.id ?

                                                <input
                                                    value={r.application_fee_paid || 0}
                                                    onChange={(e) => handleChange(r.id, "application_fee_paid", e.target.value)}
                                                />

                                                :

                                                r.application_fee_paid

                                            }

                                        </td>


                                        <td>

                                            {editingRow === r.id ?

                                                <input
                                                    value={r.admission_fee_paid || 0}
                                                    onChange={(e) => handleChange(r.id, "admission_fee_paid", e.target.value)}
                                                />

                                                :

                                                r.admission_fee_paid

                                            }

                                        </td>



                                        <td>

                                            {editingRow === r.id ?

                                                <input
                                                    value={r.room_rent_paid || 0}
                                                    onChange={(e) => handleChange(r.id, "room_rent_paid", e.target.value)}
                                                />

                                                :

                                                r.room_rent_paid

                                            }

                                        </td>



                                        <td>

                                            {editingRow === r.id ?

                                                <input
                                                    value={r.establishment_charges_paid || 0}
                                                    onChange={(e) => handleChange(r.id, "establishment_charges_paid", e.target.value)}
                                                />

                                                :

                                                r.establishment_charges_paid

                                            }

                                        </td>



                                        <td>

                                            {editingRow === r.id ?

                                                <input
                                                    value={r.caution_deposit_paid || 0}
                                                    onChange={(e) => handleChange(r.id, "caution_deposit_paid", e.target.value)}
                                                />

                                                :

                                                r.caution_deposit_paid

                                            }

                                        </td>



                                        <td>

                                            {editingRow === r.id ?

                                                <input
                                                    value={r.mess_advance_paid || 0}
                                                    onChange={(e) => handleChange(r.id, "mess_advance_paid", e.target.value)}
                                                />

                                                :

                                                r.mess_advance_paid

                                            }

                                        </td>


                                        <td>{r.total_paid}</td>

                                        <td>

                                            {editingRow === r.id ?

                                                <>
                                                    <button onClick={() => saveRow(r)}>Save</button>
                                                    <button onClick={stopEditing}>Cancel</button>
                                                </>

                                                :

                                                <button onClick={() => startEditing(r.id)}>Edit</button>

                                            }

                                        </td>

                                    </tr>

                                )

                            })}

                        </tbody>

                    </table>

                )}

            </div>

            {/* Pagination */}

            <div className="pagination">

                <span>
                    Showing {startIndex + 1} – {endIndex} of {totalRows}
                </span>

                <div className="pagination-controls">

                    <button disabled={page === 1} onClick={() => setPage(page - 1)}>Prev</button>

                    <span>
                        Page {page} of {totalPages}
                    </span>

                    <button disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</button>

                </div>

            </div>

            {/* Password Popup */}

            {passwordPopup && (

                <div className="popup">

                    <div className="popup-inner">
                        <h3>Admin Authentication</h3>
                        <p style={{ fontSize: 13, color: "#666" }}>
                            Enter password to modify fee structure
                        </p>
                        <input
                            className="password-input"
                            type="password"
                            placeholder="Enter admin password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />

                        <div style={{ marginTop: 10 }}>

                            <button
                                onClick={async () => {

                                    const res = await fetch("http://127.0.0.1:8000/verify-admin-password", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ password })
                                    });

                                    if (res.ok) {

                                        setPasswordPopup(false);
                                        setEditingFees(true);

                                    } else {

                                        alert("Wrong password");

                                    }

                                }}
                            >
                                Submit
                            </button>

                            <button onClick={() => setPasswordPopup(false)}>
                                Cancel
                            </button>

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
}

export default StudentFees;