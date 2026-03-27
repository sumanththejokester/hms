import { useEffect, useState } from "react";
import "./Students.css";

const PAGE_SIZE = 50;
const API = "http://127.0.0.1:8000";

function Students() {

    const [students, setStudents] = useState([]);
    const [filteredStudents, setFilteredStudents] = useState([]);

    const [file, setFile] = useState(null);
    const [search, setSearch] = useState("");

    const [page, setPage] = useState(1);

    const [loadingTable, setLoadingTable] = useState(false);
    const [loadingUpload, setLoadingUpload] = useState(false);

    const [showDialog, setShowDialog] = useState(false);
    const [editMode, setEditMode] = useState(false);

    const emptyStudent = {
        regno: "",
        rno: "",
        rank: "",
        htno: "",
        doa: "",
        dob: "",
        sname: "",
        sex: "",
        fname: "",
        mname: "",
        add1: "",
        add2: "",
        add3: "",
        pin: "",
        scellno: "",
        pcellno: "",
        occupation: "",
        income: "",
        caste: "",
        tenth: "",
        yop: "",
        inter: "",
        inter_yop: "",
        fee: "",
        splfee: "",
        email: "",
        aadhaar: ""
    };

    const fieldLabels = {
        regno: "Registration Number",
        rno: "Roll Number",
        rank: "Entrance Rank",
        htno: "Hall Ticket Number",
        doa: "Date of Admission",
        dob: "Date of Birth",
        sname: "Student Name",
        sex: "Gender",
        fname: "Father Name",
        mname: "Mother Name",
        add1: "Address Line 1",
        add2: "Address Line 2",
        add3: "Address Line 3",
        pin: "PIN Code",
        scellno: "Student Mobile",
        pcellno: "Parent Mobile",
        occupation: "Parent Occupation",
        income: "Family Income",
        caste: "Caste",
        tenth: "10th Results",
        yop: "10th Year of Passing",
        inter: "Intermediate Results",
        inter_yop: "Inter Year of Passing",
        fee: "Total Fee",
        splfee: "Special Fee",
        email: "Email",
        aadhaar: "Aadhaar Number"
    };

    const [formData, setFormData] = useState(emptyStudent);

    // ================= LOAD STUDENTS =================

    const loadStudents = async () => {

        setLoadingTable(true);

        const res = await fetch(`${API}/students`);
        const data = await res.json();

        setStudents(data);

        // reset filters
        setFilteredStudents(data);

        // reset search bar
        setSearch("");

        // reset pagination
        setPage(1);

        setLoadingTable(false);
    };

    useEffect(() => {
        loadStudents();
    }, []);

    // ================= UPLOAD =================

    const uploadExcel = async () => {

        if (!file) {
            alert("Select Excel file");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        setLoadingUpload(true);

        const res = await fetch(`${API}/students/upload`, {
            method: "POST",
            body: formData
        });

        const data = await res.json();

        alert(`Inserted: ${data.inserted} | Skipped: ${data.skipped_existing}`);

        loadStudents();

        setLoadingUpload(false);
    };

    // ================= SEARCH =================

    const searchStudents = () => {

        if (!search.trim()) {
            setFilteredStudents(students);
            return;
        }

        const query = search.toLowerCase();

        const filtered = students.filter((s) =>
            (s.sname || "").toLowerCase().includes(query) ||
            (s.htno || "").toLowerCase().includes(query) ||
            (s.regno || "").toLowerCase().includes(query)
        );

        setFilteredStudents(filtered);
        setPage(1);
    };

    // ================= ADD / EDIT =================

    const openAdd = () => {
        setEditMode(false);
        setFormData(emptyStudent);
        setShowDialog(true);
    };

    const openEdit = (student) => {
        setEditMode(true);
        setFormData(student);
        setShowDialog(true);
    };

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const saveStudent = async () => {

        if (!formData.regno.trim()) {
            alert("Registration Number cannot be empty");
            return;
        }

        if (!formData.sname.trim()) {
            alert("Student Name cannot be empty");
            return;
        }

        let res;

        if (editMode) {

            res = await fetch(`${API}/students/${formData.regno}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            });

        } else {

            res = await fetch(`${API}/students`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            });

        }

        if (!res.ok) {
            alert("Save failed");
            return;
        }

        setShowDialog(false);

        await loadStudents();
    };

    const deleteStudent = async (regno) => {

        const confirmDelete = window.confirm(
            `Delete student ${regno}?`
        );

        if (!confirmDelete) return;

        const res = await fetch(`${API}/students/${regno}`, {
            method: "DELETE"
        });

        if (!res.ok) {
            alert("Delete failed");
            return;
        }

        await loadStudents();
    };

    // ================= PAGINATION =================

    const totalRows = filteredStudents.length;

    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

    const startIndex = (page - 1) * PAGE_SIZE;

    const endIndex = Math.min(startIndex + PAGE_SIZE, totalRows);

    const pageData = filteredStudents.slice(startIndex, endIndex);

    // ================= UI =================

    return (

        <div className="students-container">

            <div className="students-toolbar">

                <div className="upload-area">

                    <input
                        type="file"
                        accept=".xlsx"
                        onChange={(e) => setFile(e.target.files[0])}
                    />

                    <button
                        className="primary-btn"
                        onClick={uploadExcel}
                        disabled={loadingUpload}
                    >
                        {loadingUpload ? "Uploading..." : "Upload Excel"}
                    </button>

                </div>

                <div className="search-area">

                    <input
                        type="text"
                        placeholder="Search student..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />

                    <button
                        className="primary-btn"
                        onClick={searchStudents}
                    >
                        Search
                    </button>

                    <button
                        className="secondary-btn"
                        onClick={() => {
                            setSearch("");
                            setFilteredStudents(students);
                            setPage(1);
                        }}
                    >
                        ↺
                    </button>

                    <button
                        className="primary-btn"
                        onClick={openAdd}
                    >
                        Add Student
                    </button>

                </div>

            </div>

            <div className="students-table-wrapper">

                {loadingTable && <p><strong>Loading students...</strong></p>}

                {!loadingTable && (

                    <>
                        <table className="students-table">

                            <thead>
                                <tr>
                                    <th>Reg No</th>
                                    <th>HT No</th>
                                    <th>Name</th>
                                    <th>Gender</th>
                                    <th>Caste</th>
                                    <th>Phone</th>
                                    <th>Email</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {pageData.map((s) => (

                                    <tr key={s.regno}>
                                        <td>{s.regno}</td>
                                        <td>{s.htno}</td>
                                        <td>{s.sname}</td>
                                        <td>{s.sex}</td>
                                        <td>{s.caste}</td>
                                        <td>{s.scellno}</td>
                                        <td>{s.email}</td>
                                        <td>
                                            <div style={{ display: "flex", gap: "6px" }}>
                                                <button onClick={() => openEdit(s)}>
                                                    Edit
                                                </button>

                                                <button
                                                    className="secondary-btn"
                                                    onClick={() => deleteStudent(s.regno)}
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

            <div className="pagination">

                <span>
                    Showing {startIndex + 1} – {endIndex} of {totalRows}
                </span>

                <div >

                    <button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                    >
                        Prev
                    </button>

                    <span> Page {page} of {totalPages} </span>

                    <button
                        disabled={page === totalPages}
                        onClick={() => setPage(page + 1)}
                    >
                        Next
                    </button>

                </div>

            </div>

            {/* DIALOG */}

            {showDialog && (

                <div className="dialog-overlay">

                    <div className="dialog">

                        <h3>{editMode ? "Edit Student" : "Add Student"}</h3>

                        <div className="form-grid">

                            {Object.keys(emptyStudent).map((key) => (

                                <div key={key} className="form-field">

                                    <label>{fieldLabels[key]}</label>

                                    <input
                                        name={key}
                                        value={formData[key] || ""}
                                        onChange={handleChange}
                                        disabled={editMode && key === "regno"}
                                    />

                                </div>

                            ))}

                        </div>

                        <div className="dialog-buttons">

                            <button onClick={() => setShowDialog(false)}>
                                Cancel
                            </button>

                            <button onClick={saveStudent}>
                                Save
                            </button>

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
}

export default Students;