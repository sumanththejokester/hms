import { useState, useEffect, useRef } from "react";

export default function Hostel() {
    const scrollRef = useRef();
    const [data, setData] = useState({ months: [], rows: [] });
    const [file, setFile] = useState(null);
    const [totalMonths, setTotalMonths] = useState(0);

    const [loadingTable, setLoadingTable] = useState(false);
    const [loadingUpload, setLoadingUpload] = useState(false);

    const [offset, setOffset] = useState(() => {
        const savedOffset = sessionStorage.getItem("hostel_offset");
        return savedOffset ? Number(savedOffset) : 0;
    });

    const [displayMode, setDisplayMode] = useState("table");

    const [cache, setCache] = useState(() => {
        const saved = sessionStorage.getItem("hostel_cache");
        return saved ? JSON.parse(saved) : {};
    });

    const [showDialog, setShowDialog] = useState(false);
    const [formData, setFormData] = useState({});
    const [isEdit, setIsEdit] = useState(false);

    const hasNext = offset > 0;
    const hasPrevious = offset + data.months.length < totalMonths;

    // ================= SAVE CACHE TO SESSION =================

    useEffect(() => {
        sessionStorage.setItem("hostel_cache", JSON.stringify(cache));
    }, [cache]);

    useEffect(() => {
        sessionStorage.setItem("hostel_offset", offset);
    }, [offset]);

    // ================= FETCH =================

    const fetchData = async (force = false) => {
        if (!force && cache[offset]) {
            setData(cache[offset]);
            return;
        }

        try {
            setLoadingTable(true);

            const res = await fetch(
                `http://127.0.0.1:8000/hostel?limit=12&offset=${offset}`
            );

            const json = await res.json();
            setTotalMonths(json.totalMonths);

            const updatedCache = { ...cache, [offset]: json };
            setCache(updatedCache);
            setData(json);

        } catch (err) {
            console.error(err);
        } finally {
            setLoadingTable(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [offset]);

    // ================= UPLOAD =================

    const handleUpload = async () => {
        if (!file) return alert("Select file");

        const formData = new FormData();
        formData.append("file", file);

        try {
            setLoadingUpload(true);

            const res = await fetch(
                "http://127.0.0.1:8000/hostel/upload",
                {
                    method: "POST",
                    body: formData
                }
            );

            if (!res.ok) {
                alert("Upload failed");
                return;
            }

            // CLEAR CACHE AFTER UPLOAD
            sessionStorage.removeItem("hostel_cache");
            sessionStorage.removeItem("hostel_offset");

            setCache({});
            setOffset(0);
            fetchData();

        } catch (err) {
            alert("Upload failed");
        } finally {
            setLoadingUpload(false);
        }
        fetchData();
    };

    const handleAdd = () => {
        const emptyRow = { item_name: "" };
        data.months.forEach(m => emptyRow[m] = 0);

        setFormData(emptyRow);
        setIsEdit(false);
        setShowDialog(true);
    };

    const handleEdit = (row) => {
        const cleaned = {
            item_name: row.item_name,
            original_name: row.item_name   // 🔥 important
        };

        data.months.forEach(month => {
            cleaned[month] = row[month] ?? 0;
        });

        setFormData(cleaned);
        setIsEdit(true);
        setShowDialog(true);
    };

    const handleDelete = async (item_name) => {
        if (!window.confirm("Delete this item?")) return;

        // 🔥 UI UPDATE FIRST
        const updatedRows = data.rows.filter(r => r.item_name !== item_name);

        const updatedData = {
            ...data,
            rows: updatedRows
        };

        setData(updatedData);

        // 🔥 UPDATE CACHE
        setCache(prev => ({
            ...prev,
            [offset]: updatedData
        }));

        // 🔥 BACKEND CALL
        fetch("http://127.0.0.1:8000/hostel/delete", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ item_name })
        }).catch(err => {
            console.error("Delete failed", err);
        });
    };

    const handleSave = async () => {
        const url = isEdit
            ? "http://127.0.0.1:8000/hostel/update-full"
            : "http://127.0.0.1:8000/hostel/add";

        const payload = {
            ...formData,
            item_name: formData.item_name.trim()
        };

        // 🔥 UI UPDATE FIRST (instant)
        let updatedRows;

        if (isEdit) {
            updatedRows = data.rows.map(r =>
                r.item_name === formData.original_name ? payload : r
            );
        } else {
            updatedRows = [...data.rows, payload];
        }

        const updatedData = {
            ...data,
            rows: updatedRows
        };

        setData(updatedData);

        // 🔥 UPDATE CACHE ALSO
        setCache(prev => ({
            ...prev,
            [offset]: updatedData
        }));

        setShowDialog(false);

        // 🔥 BACKEND CALL (no waiting)
        fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        }).catch(err => {
            console.error("Save failed", err);
        });
    };

    // ================= STYLES =================

    const tabButton = (active) => ({
        padding: "8px 16px",
        marginLeft: "8px",
        borderRadius: "6px",
        border: "1px solid #ccc",
        background: active ? "#222" : "#eee",
        color: active ? "white" : "black",
        cursor: "pointer",
        fontWeight: active ? "bold" : "normal"
    });

    const navButton = (disabled) => ({
        padding: "8px 16px",
        marginRight: "10px",
        borderRadius: "6px",
        border: "none",
        background: disabled ? "#bbb" : "#222",
        color: "white",
        cursor: disabled ? "not-allowed" : "pointer"
    });

    return (
        <div style={{
            padding: 20,
            background: "white",
            color: "black",

            width: "100%",
            maxWidth: "100vw",        // 🔥 LIMIT TO SCREEN
            overflowX: "hidden",      // 🔥 BLOCK PAGE SCROLL

            boxSizing: "border-box"
        }}>

            {/* ================= TOP BAR ================= */}
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8
                }}
            >
                {/* LEFT - Upload */}
                <div>
                    <input
                        type="file"
                        onChange={e => setFile(e.target.files[0])}
                    />

                    <button
                        onClick={handleUpload}
                        disabled={loadingUpload}
                        style={{
                            marginLeft: 10,
                            padding: "8px 14px",
                            background: "#222",
                            color: "white",
                            border: "none",
                            borderRadius: "6px"
                        }}
                    >
                        {loadingUpload ? "Uploading..." : "Upload Excel"}
                    </button>
                </div>

                {/* RIGHT - Mode Buttons */}
                <div>
                    <button
                        onClick={handleAdd}
                        style={{
                            marginRight: 10,
                            padding: "8px 14px",
                            background: "#222",
                            color: "white",
                            border: "none",
                            borderRadius: "6px"
                        }}
                    >
                        Add Item
                    </button>
                    <button
                        style={tabButton(displayMode === "table")}
                        onClick={() => setDisplayMode("table")}
                    >
                        Table View
                    </button>

                    <button
                        style={tabButton(displayMode === "graph")}
                        onClick={() => setDisplayMode("graph")}
                    >
                        Graph View
                    </button>
                </div>
            </div>

            {/* ================= NAVIGATION ================= */}
            <div style={{ marginBottom: 15 }}>
                <button
                    disabled={!hasPrevious}
                    style={navButton(!hasPrevious)}
                    onClick={() => setOffset(offset + 12)}
                >
                    ⬅ Previous 12 Months
                </button>

                <button
                    disabled={!hasNext}
                    style={navButton(!hasNext)}
                    onClick={() => setOffset(offset - 12)}
                >
                    Next 12 Months ➡
                </button>
            </div>

            {loadingTable && <p><strong>Loading hostel data...</strong></p>}

            {/* ================= TABLE ================= */}
            {displayMode === "table" && !loadingTable && (
                <div style={{ width: "100%", overflow: "hidden" }}>

                    <div className="hostel-table-wrapper" ref={scrollRef}>
                        <div className="hostel-table" border="1">
                            <table border="1" >
                                <thead>
                                    <tr>
                                        <th style={{ width: "180px" }}>Item</th>
                                        {data.months.map(month => (
                                            <th key={month} style={{ width: "120px" }}>
                                                {month}
                                            </th>
                                        ))}
                                        <th style={{ width: "140px" }}>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {data.rows.map((row, rowIndex) => (
                                        <tr key={rowIndex}>
                                            <td style={{ paddingLeft: "12px" }}>
                                                {row.item_name}
                                            </td>

                                            {data.months.map(month => (
                                                <td key={month} style={{ paddingLeft: "10px" }}>
                                                    {row[month] ?? 0}
                                                </td>
                                            ))}

                                            <td style={{ textAlign: "center", verticalAlign: "middle", padding: "6px 4px" }}>
                                                <div style={{ display: "inline-flex", gap: "6px" }}>
                                                    <button
                                                        onClick={() => handleEdit(row)}
                                                        style={{
                                                            padding: "3px 8px",
                                                            fontSize: "12px",
                                                            marginRight: 4,
                                                            borderRadius: "4px", lineHeight: "1.5",
                                                        }}
                                                    >
                                                        Edit
                                                    </button>

                                                    <button
                                                        onClick={() => handleDelete(row.item_name)}
                                                        style={{
                                                            padding: "3px 8px",
                                                            fontSize: "12px",
                                                            borderRadius: "4px", lineHeight: "1.5",
                                                        }}
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ================= GRAPH ================= */}
            {displayMode === "graph" && (
                <div style={{ padding: 20 }}>
                    <h3>Graph View (Skeleton)</h3>
                    <p>Integrate Chart.js / Recharts here.</p>
                </div>
            )}

            {showDialog && (
                <div className="dialog-overlay">
                    <div className="dialog">
                        <h3>{isEdit ? "Edit Item" : "Add Item"}</h3>

                        <div className="form-grid">
                            <div className="form-field">
                                <label>Item Name</label>
                                <input
                                    value={formData.item_name || ""}
                                    onChange={(e) =>
                                        setFormData({ ...formData, item_name: e.target.value })
                                    }
                                />
                            </div>

                            {data.months.map(month => (
                                <div key={month} className="form-field">
                                    <label>{month}</label>
                                    <input
                                        type="number"
                                        value={formData[month] || ""}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                [month]: e.target.value
                                            })
                                        }
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="dialog-buttons">
                            <button onClick={handleSave}>Save</button>
                            <button onClick={() => setShowDialog(false)}>Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
