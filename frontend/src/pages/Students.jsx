import { useEffect, useState } from "react";
import "./Students.css";

const PAGE_SIZE = 50;

function Students() {

    const [students, setStudents] = useState([]);
    const [filteredStudents, setFilteredStudents] = useState([]);

    const [file, setFile] = useState(null);
    const [search, setSearch] = useState("");

    const [page, setPage] = useState(1);

    const [loadingTable, setLoadingTable] = useState(false);
    const [loadingUpload, setLoadingUpload] = useState(false);

    const [cache, setCache] = useState(() => {
        const saved = sessionStorage.getItem("students_cache");
        return saved ? JSON.parse(saved) : null;
    });

    // ================= SAVE CACHE =================

    useEffect(() => {
        if (cache && cache.length > 0) {
            sessionStorage.setItem("students_cache", JSON.stringify(cache));
        }
    }, [cache]);


    const resetSearch = () => {
        setSearch("");
        setFilteredStudents(students);
        setPage(1);
    };


    const loadStudents = async () => {

        try {

            setLoadingTable(true);

            if (cache && cache.length > 0) {
                setStudents(cache);
                setFilteredStudents(cache);
                return;
            }

            const res = await fetch("http://127.0.0.1:8000/students");
            const data = await res.json();

            setStudents(data);
            setFilteredStudents(data);
            setCache(data);

        } catch (err) {
            console.error(err);
        } finally {
            setLoadingTable(false);
        }
    };

    useEffect(() => {
        loadStudents();
    }, []);


    const uploadExcel = async () => {

        if (!file) {
            alert("Select Excel file");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        try {

            setLoadingUpload(true);

            const res = await fetch(
                "http://127.0.0.1:8000/students/upload",
                {
                    method: "POST",
                    body: formData
                }
            );

            const data = await res.json();

            alert(`Inserted: ${data.inserted} | Skipped: ${data.skipped_existing}`);

            // clear cache
            sessionStorage.removeItem("students_cache");
            setCache(null);

            await loadStudents();

        } catch (err) {
            alert("Upload failed");
        } finally {
            setLoadingUpload(false);
        }
    };


    const searchStudents = () => {

        if (!search.trim()) {
            setFilteredStudents(students);
            setPage(1);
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


    const totalRows = filteredStudents.length;

    const totalPages = Math.max(
        1,
        Math.ceil(totalRows / PAGE_SIZE)
    );

    const startIndex = (page - 1) * PAGE_SIZE;
    const endIndex = Math.min(startIndex + PAGE_SIZE, totalRows);

    const pageData = filteredStudents.slice(startIndex, endIndex);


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
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                searchStudents();
                            }
                        }}
                    />

                    <button
                        className="primary-btn"
                        onClick={searchStudents}
                    >
                        Search
                    </button>

                    <button
                        className="secondary-btn"
                        onClick={resetSearch}
                        title="Reset search"
                    >
                        ↺
                    </button>


                </div>

            </div>


            <div className="students-table-wrapper">

                {loadingTable && (
                    <p><strong>Loading students...</strong></p>
                )}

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
                                    </tr>

                                ))}

                            </tbody>

                        </table>


                        <div className="pagination">

                            <span>
                                Showing {startIndex + 1} – {endIndex} of {totalRows} students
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

export default Students;
