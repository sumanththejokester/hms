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

    const [viewMode, setViewMode] = useState("view");
    const [displayMode, setDisplayMode] = useState("table");

    const [cache, setCache] = useState(() => {
        const saved = sessionStorage.getItem("hostel_cache");
        return saved ? JSON.parse(saved) : {};
    });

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

    const fetchData = async () => {
        if (cache[offset]) {
            setData(cache[offset]);
            return;
        }

        try {
            setLoadingTable(true);

            const res = await fetch(
                `http://127.0.0.1:8000/hostel?limit=12&offset=${offset}`
            );

            const json = await res.json();
            setTotalMonths(json.totalMonths);  // 🔥 important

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

    // ================= EDIT =================

    const handleCellChange = (rowIndex, month, value) => {
        const updated = { ...data };
        updated.rows[rowIndex][month] = value;
        setData(updated);
    };

    const handleCellBlur = async (item_name, month, value) => {
        let numericValue = parseFloat(value);

        if (isNaN(numericValue)) {
            numericValue = 0;
        }

        try {
            const response = await fetch("http://127.0.0.1:8000/hostel/update", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    item_name: String(item_name),
                    month: String(month),
                    value: numericValue
                })
            });

            const result = await response.json();

            if (!response.ok) {
                alert(JSON.stringify(result));
            }

        } catch (error) {
            alert("Update failed");
        }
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
                        style={tabButton(viewMode === "view")}
                        onClick={() => setViewMode("view")}
                    >
                        View
                    </button>

                    <button
                        style={tabButton(viewMode === "edit")}
                        onClick={() => setViewMode("edit")}
                    >
                        Edit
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
                                    </tr>
                                </thead>

                                <tbody>
                                    {data.rows.map((row, rowIndex) => (
                                        <tr key={rowIndex}>
                                            <td>{row.item_name}</td>

                                            {data.months.map(month => (
                                                <td key={month}>
                                                    &nbsp;{viewMode === "edit" ? (
                                                        <input
                                                            type="number"
                                                            value={row[month] ?? ""}
                                                            onChange={e =>
                                                                handleCellChange(rowIndex, month, e.target.value)
                                                            }
                                                            onBlur={e =>
                                                                handleCellBlur(
                                                                    row.item_name,
                                                                    month,
                                                                    e.target.value
                                                                )
                                                            }
                                                            style={{
                                                                width: "100%",
                                                                padding: "4px",
                                                                border: "1px solid #ccc",
                                                                borderRadius: "4px",
                                                                background: "white",
                                                                color: "black"
                                                            }}
                                                        />
                                                    ) : (
                                                        row[month] ?? 0
                                                    )}
                                                </td>
                                            ))}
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
        </div>
    );
}
