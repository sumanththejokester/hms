import { useEffect, useState } from "react";

function UnknownPayments() {

    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);

    const load = async () => {

        try {

            setLoading(true);

            const res = await fetch(
                "http://127.0.0.1:8000/fees/unknown"
            );

            const data = await res.json();

            setRows(data);

        } catch (err) {

            console.error(err);

        } finally {

            setLoading(false);

        }

    };

    useEffect(() => {
        load();
    }, []);

    return (

        <div className="students-container">

            <h2>Unknown Payments</h2>

            {loading && <p>Loading...</p>}

            {!loading && (

                <table className="students-table">

                    <thead>

                        <tr>
                            <th>Bank</th>
                            <th>Reg No</th>
                            <th>Name</th>
                            <th>Amount</th>
                        </tr>

                    </thead>

                    <tbody>

                        {rows.length === 0 && (
                            <tr>
                                <td colSpan="4">No unknown payments</td>
                            </tr>
                        )}

                        {rows.map((r) => (

                            <tr key={r.id}>
                                <td>{r.bank}</td>
                                <td>{r.regno}</td>
                                <td>{r.student_name}</td>
                                <td>{r.amount}</td>
                            </tr>

                        ))}

                    </tbody>

                </table>

            )}

        </div>

    );
}

export default UnknownPayments;