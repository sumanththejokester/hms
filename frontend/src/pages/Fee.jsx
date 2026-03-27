import { useEffect, useState } from "react";

const PAGE_SIZE = 50;

function Fee() {

    const [tab, setTab] = useState("hdfc");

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

    const [showDialog, setShowDialog] = useState(false);
    const [editModeDialog, setEditModeDialog] = useState(false);
    const [formData, setFormData] = useState({});

    const [search, setSearch] = useState("");
    const [filteredData, setFilteredData] = useState([]);

    const emptyFee = {
        date: "",
        regno: "",
        student_name: "",
        class_name: "",
        voucher_number: "",
        fee_type: "",
        payment_mode: "",
        amount: ""
    };

    const openAddDialog = () => {
        setEditModeDialog(false);
        setFormData(emptyFee);
        setShowDialog(true);
    };
    // ===== DIALOG EDIT =====

    const openEditDialog = (row) => {
        setEditModeDialog(true);
        setFormData(row);
        setShowDialog(true);
    };

    const handleDialogChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const saveDialog = async () => {

        try {

            let res;

            if (editModeDialog) {

                res = await fetch(
                    `http://127.0.0.1:8000/fees/${tab}/update/${formData.id}`,
                    {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(formData)
                    }
                );

            } else {

                res = await fetch(
                    `http://127.0.0.1:8000/fees/${tab}`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(formData)
                    }
                );

            }

            if (!res.ok) throw new Error();

            alert(editModeDialog ? "Updated" : "Added");

            setShowDialog(false);

            setSearch("");
            setFilteredData([]);
            sessionStorage.removeItem("fees_cache");
            setCache({});

            if (tab === "hdfc") await loadHDFCFee(true);
            else await loadSBIFee(true);

        } catch {
            alert("Save failed");
        }
    };

    // ===== DELETE =====

    const deleteRow = async (id) => {

        const confirmDelete = window.confirm("Delete this entry?");
        if (!confirmDelete) return;

        try {

            const res = await fetch(
                `http://127.0.0.1:8000/fees/${tab}/${id}`,
                { method: "DELETE" }
            );

            if (!res.ok) throw new Error();

            alert("Deleted");
            setSearch("");
            setFilteredData([]);

            if (tab === "hdfc") await loadHDFCFee(true);
            else await loadSBIFee(true);

        } catch {
            alert("Delete failed");
        }
    };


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

        // ✅ RESET SEARCH
        setSearch("");
        setFilteredData([]);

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
    useEffect(() => {
        setFilteredData(data);
    }, [data]);

    const searchFees = () => {

        if (!search.trim()) {
            setFilteredData(data);
            return;
        }

        const query = search.toLowerCase();

        const filtered = data.filter(row =>
            Object.values(row).some(value =>
                String(value || "")
                    .toLowerCase()
                    .includes(query)
            )
        );

        setFilteredData(filtered);
        setPage(1);
    };

    const resetSearch = () => {
        setSearch("");
        setFilteredData(data);
        setPage(1);
    };

    const totalRows = filteredData.length;

    const totalPages = Math.max(
        1,
        Math.ceil(totalRows / PAGE_SIZE)
    );

    const startIndex = (page - 1) * PAGE_SIZE;
    const endIndex = Math.min(startIndex + PAGE_SIZE, totalRows);

    const pageData = filteredData.slice(startIndex, endIndex);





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

                    <div className="search-area">

                        <input
                            type="text"
                            placeholder="Search fee..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />

                        <button
                            className="primary-btn"
                            onClick={searchFees}
                        >
                            Search
                        </button>

                        <button
                            className="secondary-btn"
                            onClick={resetSearch}
                        >
                            ↺
                        </button>

                    </div>

                    <button
                        className="primary-btn"
                        onClick={openAddDialog}
                    >
                        Add Fee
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

                                    <th>Actions</th>
                                </tr>

                            </thead>

                            <tbody>

                                {pageData.map((f) => (

                                    <tr key={f.id}>

                                        <td>
                                            {f.date}
                                        </td>

                                        <td>
                                            {f.regno}
                                        </td>

                                        <td>
                                            {f.student_name}
                                        </td>

                                        <td>
                                            {f.class_name}
                                        </td>

                                        <td>
                                            {f.voucher_number}
                                        </td>

                                        <td>
                                            {f.fee_type}
                                        </td>

                                        <td>
                                            {f.payment_mode}
                                        </td>

                                        <td>
                                            {f.amount}
                                        </td>



                                        <td>
                                            <div style={{ display: "flex", gap: "6px" }}>
                                                <button onClick={() => openEditDialog(f)}>Edit</button>

                                                <button
                                                    className="secondary-btn"
                                                    onClick={() => deleteRow(f.id)}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>

                                ))}

                            </tbody>

                        </table>




                    </>

                )}

            </div>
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
            {showDialog && (

                <div className="dialog-overlay">

                    <div className="dialog">

                        <h3>{editModeDialog ? "Edit Fee" : "Add Fee"}</h3>

                        <div className="form-grid">

                            {Object.keys(formData).map((key) => (

                                <div key={key} className="form-field">

                                    <label>{key}</label>

                                    <input
                                        name={key}
                                        value={formData[key] || ""}
                                        onChange={handleDialogChange}
                                        disabled={editModeDialog && key === "regno"}
                                    />

                                </div>

                            ))}

                        </div>

                        <div className="dialog-buttons">

                            <button onClick={() => setShowDialog(false)}>
                                Cancel
                            </button>

                            <button onClick={saveDialog}>
                                Save
                            </button>

                        </div>

                    </div>

                </div>

            )}
        </div>

    );

}

export default Fee;
