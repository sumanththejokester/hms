import { useEffect, useState } from "react";

function FeeStructure() {

    const [fees,setFees] = useState({});
    const [editing,setEditing] = useState(false);
    const [password,setPassword] = useState("");

    const load = async () => {
        const res = await fetch("http://127.0.0.1:8000/fee-structure");
        const data = await res.json();
        setFees(data);
    };

    useEffect(()=>{load()},[]);

    const save = async () => {

        const res = await fetch("http://127.0.0.1:8000/fee-structure/update",{
            method:"PUT",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({...fees,password})
        });

        if(res.ok){
            alert("Saved");
            setEditing(false);
        }else{
            alert("Wrong password");
        }
    };

    return (

        <div className="fee-structure">

            <h3>Fee Structure</h3>

            <table>

                <tbody>

                {Object.keys(fees).map(key=>(
                    <tr key={key}>
                        <td>{key}</td>

                        <td>
                        {editing ?
                            <input
                            value={fees[key]}
                            onChange={e=>setFees({...fees,[key]:e.target.value})}
                            />
                        :
                            fees[key]
                        }
                        </td>
                    </tr>
                ))}

                </tbody>

            </table>

            {!editing &&
            <button onClick={()=>setEditing(true)}>Edit</button>
            }

            {editing &&
            <>
                <input
                placeholder="Admin Password"
                value={password}
                onChange={e=>setPassword(e.target.value)}
                />

                <button onClick={save}>Save</button>
            </>
            }

        </div>

    );
}

export default FeeStructure;