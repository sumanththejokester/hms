import { useEffect, useState } from "react";

const PAGE_SIZE = 50;

function Fee() {

    const [tab, setTab] = useState("hdfc");
    const [mode, setMode] = useState("view");

    const [file, setFile] = useState(null);

    const [hdfcFees, setHdfcFees] = useState([]);
    const [sbiFees, setSbiFees] = useState([]);

    const [loadingUpload, setLoadingUpload] = useState(false);
    const [loadingTable, setLoadingTable] = useState(false);

    const [page, setPage] = useState(1);

    const [cache, setCache] = useState(() => {
        const saved = sessionStorage.getItem("fees_cache");
        return saved ? JSON.parse(saved) : {};
    });


    // ================= SAVE CACHE =================

    useEffect(() => {
        sessionStorage.setItem(
            "fees_cache",
            JSON.stringify(cache)
        );
    }, [cache]);


    // ================= LOAD HDFC =================

    const loadHDFCFee = async (forceReload = false) => {

        try {

            setLoadingTable(true);

            if (!forceReload && cache.hdfc) {
                setHdfcFees(cache.hdfc);
                return;
            }

            const res = await fetch(
                "http://127.0.0.1:8000/fees/hdfc"
            );

            const data = await res.json();

            setHdfcFees(data);

            setCache(prev => ({
                ...prev,
                hdfc: data
            }));

        } catch (err) {
            console.error(err);
        } finally {
            setLoadingTable(false);
        }

    };


    // ================= LOAD SBI =================

    const loadSBIFee = async (forceReload = false) => {

        try {

            setLoadingTable(true);

            if (!forceReload && cache.sbi) {
                setSbiFees(cache.sbi);
                return;
            }

            const res = await fetch(
                "http://127.0.0.1:8000/fees/sbi"
            );

            const data = await res.json();

            setSbiFees(data);

            setCache(prev => ({
                ...prev,
                sbi: data
            }));

        } catch (err) {
            console.error(err);
        } finally {
            setLoadingTable(false);
        }

    };


    useEffect(() => {

        setPage(1);

        setFile(null);

        const fileInput = document.querySelector("input[type='file']");
        if (fileInput) fileInput.value = "";

        if (tab === "hdfc") loadHDFCFee();
        if (tab === "sbi") loadSBIFee();

    }, [tab]);


    // ================= UPLOAD =================

    const uploadFile = async () => {

        if (!file) {
            alert("Select Excel file");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        try {

            setLoadingUpload(true);

            const res = await fetch(
                `http://127.0.0.1:8000/fees/${tab}/upload`,
                {
                    method: "POST",
                    body: formData
                }
            );

            const data = await res.json();

            let msg = `Inserted: ${data.inserted}\nSkipped: ${data.skipped}`;

            if (data.errors?.length) {

                msg += "\n\nErrors:\n";

                data.errors.slice(0, 10).forEach(e => {
                    msg += `Sheet: ${e.sheet_name} | Row: ${e.row_number} | ${e.reason}\n`;
                });

            }

            alert(msg);

            // ✅ CLEAR CACHE COMPLETELY
            sessionStorage.removeItem("fees_cache");
            setCache({});

            setPage(1);

            // ✅ FORCE RELOAD FROM SERVER
            if (tab === "hdfc") {
                await loadHDFCFee(true);
            } else {
                await loadSBIFee(true);
            }

        } catch (err) {
            alert("Upload failed");
        } finally {
            setLoadingUpload(false);
        }

    };


    // ================= DATA =================

    const data = tab === "hdfc" ? hdfcFees : sbiFees;

    const totalRows = data.length;

    const totalPages = Math.max(
        1,
        Math.ceil(totalRows / PAGE_SIZE)
    );

    const startIndex = (page - 1) * PAGE_SIZE;
    const endIndex = Math.min(startIndex + PAGE_SIZE, totalRows);

    const pageData = data.slice(startIndex, endIndex);


    // ================= EDIT HANDLER =================

    const handleEdit = (id, field, value) => {

        if (tab === "hdfc") {

            const updated = hdfcFees.map(r =>
                r.id === id ? { ...r, [field]: value } : r
            );

            setHdfcFees(updated);

        } else {

            const updated = sbiFees.map(r =>
                r.id === id ? { ...r, [field]: value } : r
            );

            setSbiFees(updated);

        }

    };


    // ================= SAVE EDIT =================

    const saveRow = async (row) => {

        try {

            await fetch(
                `http://127.0.0.1:8000/fees/${tab}/update/${row.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(row)
                }
            );

            alert("Updated");

        } catch (err) {
            alert("Update failed");
        }

    };


    return (

        <div className="students-container">


            {/* BANK TABS */}

            <div className="students-toolbar">

                {/* LEFT SIDE */}

                <div className="upload-area">

                    <button
                        className="primary-btn"
                        onClick={() => setTab("hdfc")}
                        style={{ background: tab === "hdfc" ? "#111" : "#ccc" }}
                    >
                        HDFC
                    </button>

                    <button
                        className="primary-btn"
                        onClick={() => setTab("sbi")}
                        style={{ background: tab === "sbi" ? "#111" : "#ccc" }}
                    >
                        SBI
                    </button>

                </div>


                {/* RIGHT SIDE */}

                <div className="upload-area">

                    <button
                        className="primary-btn"
                        onClick={() => setMode("view")}
                        style={{ background: mode === "view" ? "#111" : "#ccc" }}
                    >
                        View
                    </button>

                    <button
                        className="primary-btn"
                        onClick={() => setMode("edit")}
                        style={{ background: mode === "edit" ? "#111" : "#ccc" }}
                    >
                        Edit
                    </button>

                </div>

            </div>




            {/* UPLOAD */}

            <div className="students-toolbar">

                <div className="upload-area">

                    <input
                        type="file"
                        accept=".xlsx"
                        onChange={(e) => setFile(e.target.files[0])}
                    />

                    <button
                        className="primary-btn"
                        onClick={uploadFile}
                        disabled={loadingUpload}
                    >
                        {loadingUpload ? "Uploading..." : "Upload File"}
                    </button>

                </div>

            </div>


            {/* TABLE */}

            <div className="students-table-wrapper">

                {loadingTable && (
                    <p><strong>Loading data...</strong></p>
                )}

                {!loadingTable && (

                    <>

                        <table className="students-table">

                            <thead>

                                <tr>
                                    <th>Date</th>
                                    <th>Reg No</th>
                                    <th>Name</th>
                                    <th>Class</th>
                                    <th>Voucher</th>
                                    <th>Type</th>
                                    <th>Mode</th>
                                    <th>Amount</th>

                                    {mode === "edit" && <th>Save</th>}
                                </tr>

                            </thead>

                            <tbody>

                                {pageData.map((f) => (

                                    <tr key={f.id}>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.date || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "date", e.target.value)
                                                    }
                                                />
                                            ) : f.date}
                                        </td>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.regno || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "regno", e.target.value)
                                                    }
                                                />
                                            ) : f.regno}
                                        </td>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.student_name || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "student_name", e.target.value)
                                                    }
                                                />
                                            ) : f.student_name}
                                        </td>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.class_name || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "class_name", e.target.value)
                                                    }
                                                />
                                            ) : f.class_name}
                                        </td>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.voucher_number || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "voucher_number", e.target.value)
                                                    }
                                                />
                                            ) : f.voucher_number}
                                        </td>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.fee_type || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "fee_type", e.target.value)
                                                    }
                                                />
                                            ) : f.fee_type}
                                        </td>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.payment_mode || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "payment_mode", e.target.value)
                                                    }
                                                />
                                            ) : f.payment_mode}
                                        </td>

                                        <td>
                                            {mode === "edit" ? (
                                                <input
                                                    className="table-edit-input"
                                                    value={f.amount || ""}
                                                    onChange={(e) =>
                                                        handleEdit(f.id, "amount", e.target.value)
                                                    }
                                                />
                                            ) : f.amount}
                                        </td>


                                        {mode === "edit" && (

                                            <td>

                                                <button
                                                    onClick={() => saveRow(f)}
                                                >
                                                    Save
                                                </button>

                                            </td>

                                        )}

                                    </tr>

                                ))}

                            </tbody>

                        </table>


                        {/* PAGINATION */}

                        <div className="pagination">

                            <span>
                                Showing {startIndex + 1} – {endIndex} of {totalRows}
                            </span>

                            <div className="pagination-controls">

                                <button
                                    disabled={page === 1}
                                    onClick={() => setPage(page - 1)}
                                >
                                    Prev
                                </button>

                                <span>
                                    Page {page} of {totalPages}
                                </span>

                                <button
                                    disabled={page === totalPages}
                                    onClick={() => setPage(page + 1)}
                                >
                                    Next
                                </button>

                            </div>

                        </div>

                    </>

                )}

            </div>

        </div>

    );

}

export default Fee;
