import logging
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from database import engine, Base, SessionLocal
import models, schemas, crud
from auth import verify_password, create_access_token, verify_token
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import hashlib
from fastapi import UploadFile, File
import pandas as pd
from io import BytesIO
from typing import List


Base.metadata.create_all(bind=engine)

app = FastAPI()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/register")
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    try:
        return crud.create_user(db, user)
    except Exception as e:
        # Log full traceback for debugging in development
        logger.exception("Error while creating user")
        # Return a controlled 500 with the error message (dev only)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/login")
def login(user: schemas.UserLogin, db: Session = Depends(get_db)):
    try:
        db_user = crud.get_user_by_username(db, user.username)

        if not db_user or not verify_password(user.password, db_user.hashed_password):
            raise HTTPException(status_code=401, detail="Invalid credentials")

        token = create_access_token({"sub": db_user.username})
        return {"access_token": token}
    except HTTPException:
        # re-raise auth-related exceptions without logging as server errors
        raise
    except Exception as e:
        logger.exception("Error during login")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/me")
def get_me(payload: dict = Depends(verify_token)):
    return {"username": payload["sub"]}


@app.get("/db-check")
def db_check():
    """Simple DB connectivity check. Returns 1 when the DB is reachable."""
    try:
        # Use a short-lived connection to validate connectivity
        with engine.connect() as conn:
            result = conn.execute(text("SELECT 1")).fetchone()
            return {"db": True, "result": result[0]}
    except Exception as e:
        logger.exception("Database connectivity check failed")
        raise HTTPException(status_code=500, detail=str(e))

from schemas import HostelValueUpdate
from models import HostelMonth, HostelItem, HostelValue, StudentFeeLedger
import re
# ===============================
# Upload Hostel Excel
# ===============================

@app.post("/hostel/upload")
def upload_hostel_file(file: UploadFile = File(...), db: Session = Depends(get_db)):

    try:
        excel = pd.ExcelFile(file.file)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid Excel file")

    processed_months = []

    for sheet_name in excel.sheet_names:

        df_raw = pd.read_excel(excel, sheet_name=sheet_name, header=None)

        # ==========================
        # 1️⃣ Detect Month from Sheet Content
        # ==========================
        full_text = " ".join(
            df_raw.astype(str).fillna("").values.flatten()
        ).upper()

        month_match = re.search(
            r'(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)[^\d]*(\d{4})',
            full_text
        )

        if not month_match:
            continue  # Skip sheet if month not found

        month_full = month_match.group(1)
        year = int(month_match.group(2))

        month_map = {
            "JANUARY": "JAN",
            "FEBRUARY": "FEB",
            "MARCH": "MAR",
            "APRIL": "APR",
            "MAY": "MAY",
            "JUNE": "JUN",
            "JULY": "JUL",
            "AUGUST": "AUG",
            "SEPTEMBER": "SEP",
            "OCTOBER": "OCT",
            "NOVEMBER": "NOV",
            "DECEMBER": "DEC"
        }

        month_name = month_map.get(month_full)

        label = f"{month_name}-{year}"

        # ==========================
        # 2️⃣ Detect Header Row
        # ==========================
        header_row_index = None

        for i in range(len(df_raw)):
            row_values = df_raw.iloc[i].astype(str).str.upper().tolist()
            if "ITEM NAME" in row_values and "COST" in row_values:
                header_row_index = i
                break

        if header_row_index is None:
            continue  # Skip if no table found

        df = pd.read_excel(excel, sheet_name=sheet_name, header=header_row_index)
        df.columns = [str(col).strip().upper() for col in df.columns]

        if "ITEM NAME" not in df.columns or "COST" not in df.columns:
            continue

        # ==========================
        # 3️⃣ Create Month if not exists
        # ==========================
        month = db.query(HostelMonth).filter_by(label=label).first()

        if not month:
            month = HostelMonth(
                month_name=month_name,
                year=year,
                label=label
            )
            db.add(month)
            db.commit()
            db.refresh(month)

        # ==========================
        # 4️⃣ Insert / Update Values
        # ==========================
        for _, row in df.iterrows():

            if pd.isna(row["ITEM NAME"]) or pd.isna(row["COST"]):
                continue

            item_name = str(row["ITEM NAME"]).strip()
            amount = float(row["COST"])

            item = db.query(HostelItem).filter_by(name=item_name).first()

            if not item:
                item = HostelItem(name=item_name)
                db.add(item)
                db.commit()
                db.refresh(item)

            value = db.query(HostelValue).filter_by(
                item_id=item.id,
                month_id=month.id
            ).first()

            if value:
                value.amount = amount
            else:
                db.add(HostelValue(
                    item_id=item.id,
                    month_id=month.id,
                    amount=amount
                ))

        db.commit()
        processed_months.append(label)

    if not processed_months:
        raise HTTPException(status_code=400, detail="No valid hostel sheets found")

    return {
        "message": "Upload successful",
        "processed_months": processed_months
    }


# ===============================
# Get Hostel Data (Latest 5)
# ===============================
@app.get("/hostel")
def get_hostel_data(limit: int = 12, offset: int = 0, db: Session = Depends(get_db)):

    # 🔥 total count
    total_months = db.query(HostelMonth).count()

    months = db.query(HostelMonth).order_by(
        HostelMonth.year.desc(),
        HostelMonth.id.desc()
    ).offset(offset).limit(limit).all()

    items = db.query(HostelItem).all()

    result = {
        "months": [m.label for m in months],
        "rows": [],
        "totalMonths": total_months   # 🔥 ADD THIS
    }

    for item in items:
        row = {"item_name": item.name}

        for month in months:
            value = db.query(HostelValue).filter_by(
                item_id=item.id,
                month_id=month.id
            ).first()

            row[month.label] = value.amount if value else 0

        result["rows"].append(row)

    return result

@app.post("/hostel/add")
def add_hostel_item(data: dict, db: Session = Depends(get_db)):
    try:
        item_name = data.get("item_name")

        if not item_name:
            raise HTTPException(status_code=400, detail="Item name required")

        # 🔥 prevent duplicate
        existing = db.query(HostelItem).filter_by(name=item_name).first()
        if existing:
            raise HTTPException(status_code=400, detail="Item already exists")

        item = HostelItem(name=item_name)
        db.add(item)
        db.commit()
        db.refresh(item)

        months = db.query(HostelMonth).all()

        for month in months:
            amount = float(data.get(month.label, 0))

            db.add(HostelValue(
                item_id=item.id,
                month_id=month.id,
                amount=amount
            ))

        db.commit()

        return {"message": "Item added successfully"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    
@app.post("/hostel/update-full")
def update_full_hostel(data: dict, db: Session = Depends(get_db)):
    try:
        original_name = data.get("original_name")
        new_name = data.get("item_name")

        item = db.query(HostelItem).filter_by(name=original_name).first()

        if not item:
            raise HTTPException(status_code=404, detail="Item not found")

        # 🔥 update name if changed
        item.name = new_name

        months = db.query(HostelMonth).all()

        for month in months:
            value = float(data.get(month.label, 0))

            obj = db.query(HostelValue).filter_by(
                item_id=item.id,
                month_id=month.id
            ).first()

            if obj:
                obj.amount = value
            else:
                db.add(HostelValue(
                    item_id=item.id,
                    month_id=month.id,
                    amount=value
                ))

        db.commit()

        return {"message": "Updated successfully"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    
@app.delete("/hostel/delete")
def delete_hostel_item(data: dict, db: Session = Depends(get_db)):
    try:
        item_name = data.get("item_name")

        item = db.query(HostelItem).filter_by(name=item_name).first()

        if not item:
            raise HTTPException(status_code=404, detail="Item not found")

        # delete values first
        db.query(HostelValue).filter_by(item_id=item.id).delete()

        db.delete(item)
        db.commit()

        return {"message": "Deleted successfully"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    

# ===============================
# Update Single Cell
# ===============================
@app.put("/hostel/value/{value_id}")
def update_hostel_value(
    value_id: int,
    payload: HostelValueUpdate,
    db: Session = Depends(get_db)
):

    value = db.query(HostelValue).filter_by(id=value_id).first()

    if not value:
        raise HTTPException(status_code=404, detail="Value not found")

    value.amount = payload.amount
    db.commit()

    return {"message": "Updated successfully"}



@app.put("/hostel/value/{value_id}")
def update_value(value_id: int, amount: float, db: Session = Depends(get_db)):

    value = db.query(HostelValue).filter_by(id=value_id).first()

    if not value:
        raise HTTPException(status_code=404, detail="Not found")

    value.amount = amount
    db.commit()

    return {"message": "Updated"}


# ------------------------------
# Update expense value
# ------------------------------

from fastapi import HTTPException
from sqlalchemy.orm import Session
from models import HostelMonth, HostelItem, HostelValue
from schemas import HostelValueUpdate


@app.put("/hostel/update")
def update_hostel_value(payload: HostelValueUpdate, db: Session = Depends(get_db)):
    print("Received payload:", payload)
    try:
        month = db.query(HostelMonth).filter(
            HostelMonth.label == payload.month
        ).first()

        if not month:
            raise HTTPException(status_code=404, detail=f"Month not found: {payload.month}")

        item = db.query(HostelItem).filter(
            HostelItem.name == payload.item_name
        ).first()

        if not item:
            raise HTTPException(status_code=404, detail=f"Item not found: {payload.item_name}")

        value_obj = db.query(HostelValue).filter(
            HostelValue.month_id == month.id,
            HostelValue.item_id == item.id
        ).first()

        if value_obj:
            value_obj.amount = payload.value
        else:
            value_obj = HostelValue(
                month_id=month.id,
                item_id=item.id,
                amount=payload.value
            )
            db.add(value_obj)

        db.commit()

        return {"message": "Updated successfully"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

from models import Student
import numpy as np

def clean_phone(value):
    if value is None:
        return None
    value = str(value)
    if value.endswith(".0"):
        value = value[:-2]
    return value.strip()


@app.post("/students/upload")
def upload_students_excel(file: UploadFile = File(...), db: Session = Depends(get_db)):

    try:
        excel = pd.ExcelFile(BytesIO(file.file.read()))
    except:
        raise HTTPException(status_code=400, detail="Invalid Excel")

    inserted = 0
    skipped = 0

    for sheet_name in excel.sheet_names:

        df = pd.read_excel(excel, sheet_name=sheet_name)

        df.columns = [str(c).strip().upper() for c in df.columns]

        for _, row in df.iterrows():

            regno = str(row.get("REGNO")).strip()

            if not regno or regno == "nan":
                continue

            existing = db.query(Student).filter(Student.regno == regno).first()

            if existing:
                skipped += 1
                continue

            student = Student(
                regno = regno,
                rno = row.get("RNO"),
                rank = str(row.get("RANK")),
                htno = str(row.get("HTNO")),

                doa = str(row.get("DOA")),
                dob = str(row.get("DOB")),

                sname = str(row.get("SNAME")),
                sex = str(row.get("SEX")),

                fname = str(row.get("FNAME")),
                mname = str(row.get("MNAME")),

                add1 = str(row.get("ADD1")),
                add2 = str(row.get("ADD2")),
                add3 = str(row.get("ADD3")),

                pin = str(row.get("PIN")),

                scellno = clean_phone(row.get("SCELLNO")),
                pcellno = clean_phone(row.get("PCELLNO")),

                occupation = str(row.get("OCCUPATION")),
                income = str(row.get("INCOME")),

                caste = str(row.get("CASTE")),

                tenth = row.get("TENTH"),
                yop = str(row.get("YOP")),

                inter = row.get("INTER"),
                inter_yop = str(row.get("INTER YOP")),

                fee = row.get("FEE"),
                splfee = row.get("SPLFEE"),

                email = str(row.get("EMAIL")),
                aadhaar = str(row.get("AADHAAR")),
            )
            
            ledger = StudentFeeLedger(
                regno=student.regno,
                student_name=student.sname
            )

            db.add(ledger)
            db.add(student)
            inserted += 1

    db.commit()

    return {
        "message": "Student upload completed",
        "inserted": inserted,
        "skipped_existing": skipped
    }

import math

@app.get("/students")
def get_students(db: Session = Depends(get_db)):

    students = db.query(Student).all()

    result = []

    for s in students:

        row = s.__dict__.copy()
        row.pop("_sa_instance_state", None)

        for k, v in row.items():

            # Handle NULL
            if v is None:
                row[k] = ""

            # Handle NaN / inf
            elif isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
                row[k] = ""

        result.append(row)

    return result

@app.post("/students")
def create_student(data: dict, db: Session = Depends(get_db)):

    if not data.get("regno"):
        raise HTTPException(status_code=400, detail="regno required")

    existing = db.query(Student).filter(Student.regno == data["regno"]).first()

    if existing:
        raise HTTPException(status_code=400, detail="Student already exists")

    cleaned = {}

    for key, value in data.items():

        if value == "" or value == "nan":
            cleaned[key] = None
        else:
            cleaned[key] = value

    student = Student(**cleaned)

    ledger = StudentFeeLedger(
        regno=student.regno,
        student_name=student.sname
    )

    db.add(student)
    db.add(ledger)

    db.commit()

    return {"message": "Student added successfully"}

@app.put("/students/{regno}")
def update_student(regno: str, data: dict, db: Session = Depends(get_db)):

    student = db.query(Student).filter(Student.regno == regno).first()

    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    cleaned = {}

    for key, value in data.items():

        if value == "" or value == "nan":
            cleaned[key] = None
        else:
            cleaned[key] = value

    for key, value in cleaned.items():
        setattr(student, key, value)

    db.commit()

    return {"message": "Student updated successfully"}

@app.delete("/students/{regno}")
def delete_student(regno: str, db: Session = Depends(get_db)):

    student = db.query(Student).filter(Student.regno == regno).first()

    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    # delete ledger first
    db.query(StudentFeeLedger).filter(
        StudentFeeLedger.regno == regno
    ).delete()

    db.delete(student)

    db.commit()

    return {"message": "Student deleted successfully"}

@app.get("/student-fees")
def get_student_fees(db: Session = Depends(get_db)):

    fees = db.query(StudentFeeLedger)\
        .order_by(StudentFeeLedger.regno.asc())\
        .all()

    result = []

    for f in fees:

        row = f.__dict__.copy()
        row.pop("_sa_instance_state", None)

        # Convert None → "" for frontend safety
        for k, v in row.items():
            if v is None:
                row[k] = ""

        result.append(row)

    return result

@app.post("/student-fees")
def create_student_fee(data: dict, db: Session = Depends(get_db)):

    def to_int(val):
        try:
            return int(val)
        except:
            return 0

    fee = StudentFeeLedger(
        regno=data.get("regno"),
        student_name=data.get("student_name"),

        application_fee_paid=to_int(data.get("application_fee_paid")),
        admission_fee_paid=to_int(data.get("admission_fee_paid")),
        room_rent_paid=to_int(data.get("room_rent_paid")),
        establishment_charges_paid=to_int(data.get("establishment_charges_paid")),
        caution_deposit_paid=to_int(data.get("caution_deposit_paid")),
        mess_advance_paid=to_int(data.get("mess_advance_paid"))
    )

    fee.total_paid = (
        fee.application_fee_paid +
        fee.admission_fee_paid +
        fee.room_rent_paid +
        fee.establishment_charges_paid +
        fee.caution_deposit_paid +
        fee.mess_advance_paid
    )

    db.add(fee)
    db.commit()

    return {"message": "Added"}

@app.put("/student-fees/update/{id}")
def update_student_fee(id:int, data:dict, db:Session=Depends(get_db)):

    fee = db.query(StudentFeeLedger).filter(
        StudentFeeLedger.id == id
    ).first()

    for k,v in data.items():
        setattr(fee,k,v)

    # Recalculate total_paid from the *_paid fields. Use safe getattr with default 0.
    fee.total_paid = (
        (getattr(fee, 'application_fee_paid', 0) or 0) +
        (getattr(fee, 'admission_fee_paid', 0) or 0) +
        (getattr(fee, 'room_rent_paid', 0) or 0) +
        (getattr(fee, 'establishment_charges_paid', 0) or 0) +
        (getattr(fee, 'caution_deposit_paid', 0) or 0) +
        (getattr(fee, 'mess_advance_paid', 0) or 0)
    )

    db.commit()

    return {"success":True}

@app.delete("/student-fees/{id}")
def delete_student_fee(id: int, db: Session = Depends(get_db)):

    fee = db.query(StudentFeeLedger).filter_by(id=id).first()

    if not fee:
        raise HTTPException(status_code=404, detail="Not found")

    db.delete(fee)
    db.commit()

    return {"message": "Deleted"}

from sqlalchemy import or_

@app.get("/students/search")
def search_students(query: str, db: Session = Depends(get_db)):

    students = db.query(Student).filter(
        or_(
            Student.sname.ilike(f"%{query}%"),
            Student.htno.ilike(f"%{query}%"),
            Student.regno.ilike(f"%{query}%")
        )
    ).all()

    return students


from models import HDFCFee

@app.get("/fees/hdfc", response_model=List[schemas.HDFCFeeResponse])
def get_hdfc_fees(db: Session = Depends(get_db)):

    # Ensure table exists (safe create if missing) to avoid 500s when DB was out-of-sync
    try:
        HDFCFee.__table__.create(bind=engine, checkfirst=True)
    except Exception:
        # creation failure is non-fatal here; we'll fall back to trying a query and handle errors
        pass

    try:
        fees = db.query(HDFCFee)\
            .order_by(HDFCFee.id.desc())\
            .limit(1000)\
            .all()
        return fees
    except Exception as e:
        logger.exception("Error querying HDFC fees")
        # return an empty list so the UI doesn't break; client can retry
        return []

from models import SBIFee

@app.post("/fees/hdfc/upload")
def upload_hdfc_fee(file: UploadFile = File(...), db: Session = Depends(get_db)):

    try:
        excel = pd.ExcelFile(BytesIO(file.file.read()))
    except:
        raise HTTPException(status_code=400, detail="Invalid Excel")

    inserted = 0
    skipped = 0

    for sheet in excel.sheet_names:

        df_raw = pd.read_excel(excel, sheet_name=sheet, header=None)

        header_row = None

        for i in range(len(df_raw)):
            row = [str(x).strip().upper() for x in df_raw.iloc[i].tolist()]

            if any("REG" in c for c in row) and any("AMOUNT" in c for c in row):
                header_row = i
                break

        if header_row is None:
            continue

        df = pd.read_excel(excel, sheet_name=sheet, header=header_row)

        df.columns = [str(c).strip().upper() for c in df.columns]

        if "DATE" in df.columns:
            df["DATE"] = pd.to_datetime(
            df["DATE"],
            errors="coerce",
            format="mixed"
        )

        df = df.astype(object).where(pd.notnull(df), None)

        for index, row in df.iterrows():

            voucher = str(row.get("VOUCHER NUMBER")).strip()

            if not voucher or voucher == "nan":
                continue

            exists = db.query(HDFCFee).filter(
                HDFCFee.voucher_number == voucher
            ).first()

            if exists:

                skipped += 1

                err = UploadError(
                    bank="HDFC",
                    sheet_name=sheet,
                    row_number=index + 2,
                    voucher=voucher,
                    regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                    student_name=str(row.get("STUDENT NAME")),
                    amount=row.get("AMOUNT"),
                    reason="Duplicate voucher"
                )

                db.add(err)

                continue

            date_value = row.get("DATE")

            if isinstance(date_value, pd.Timestamp):
                date_value = date_value.to_pydatetime()

            fee = HDFCFee(
                date=date_value,
                ay=str(row.get("AY")),
                regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                student_name=str(row.get("STUDENT NAME")).replace("\xa0","").strip(),
                class_name=str(row.get("CLASS NAME")),
                voucher_number=voucher,
                fee_type=str(row.get("TYPE")),
                payment_mode=str(row.get("PAYMENT MODE")),
                cheque_number=str(row.get("CHEQUE NUMBER")),
                amount=row.get("AMOUNT")
            )

            db.add(fee)
            # db.flush()

            # result = crud.match_fee_record(db, fee, bank="HDFC")

            try:

                matched = crud.match_fee_record(db, fee, bank="HDFC")

                if not matched:

                    unknown = UnknownPayment(
                        regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                        student_name=str(row.get("STUDENT NAME")),
                        amount=row.get("AMOUNT"),
                        bank="HDFC"
                    )

                    db.add(unknown)

                    err = UploadError(
                        bank="HDFC",
                        sheet_name=sheet,
                        row_number=index + 2,
                        voucher=voucher,
                        regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                        student_name=str(row.get("STUDENT NAME")),
                        amount=row.get("AMOUNT"),
                        reason="Student not found"
                    )

                    db.add(err)

                    skipped += 1

            except Exception as e:

                err = UploadError(
                    bank="HDFC",
                    sheet_name=sheet,
                    row_number=index + 2,
                    voucher=voucher,
                    regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                    student_name=str(row.get("STUDENT NAME")),
                    amount=row.get("AMOUNT"),
                    reason=str(e)
                )

                db.add(err)

                skipped += 1

            inserted += 1

    db.commit()

    return {
        "inserted": inserted,
        "skipped": skipped
    }
    
@app.post("/fees/hdfc")
def add_hdfc_fee(data: dict, db: Session = Depends(get_db)):

    fee = HDFCFee(
        date=data.get("date"),
        ay=data.get("ay"),
        regno=(data.get("regno") or "").strip().upper(),
        student_name=data.get("student_name"),
        class_name=data.get("class_name"),
        voucher_number=data.get("voucher_number"),
        fee_type=data.get("fee_type"),
        payment_mode=data.get("payment_mode"),
        cheque_number=data.get("cheque_number"),
        amount=data.get("amount")
    )

    db.add(fee)

    try:
        matched = crud.match_fee_record(db, fee, bank="HDFC")

        if not matched:
            db.add(UnknownPayment(
                regno=fee.regno,
                student_name=fee.student_name,
                amount=fee.amount,
                bank="HDFC"
            ))

    except Exception as e:
        print("Match error:", e)

    db.commit()

    return {"message": "HDFC fee added"}

@app.post("/fees/sbi")
def add_sbi_fee(data: dict, db: Session = Depends(get_db)):

    fee = SBIFee(
        date=data.get("date"),
        regno=(data.get("regno") or "").strip().upper(),
        student_name=data.get("student_name"),
        fee_type=data.get("fee_type"),
        payment_mode=data.get("payment_mode"),
        cheque_number=data.get("cheque_number"),
        amount=data.get("amount")
    )

    db.add(fee)

    try:
        matched = crud.match_fee_record(db, fee, bank="SBI")

        if not matched:
            db.add(UnknownPayment(
                regno=fee.regno,
                student_name=fee.student_name,
                amount=fee.amount,
                bank="SBI"
            ))

    except Exception as e:
        print("Match error:", e)

    db.commit()

    return {"message": "SBI fee added"}

@app.delete("/fees/hdfc/{id}")
def delete_hdfc_fee(id: int, db: Session = Depends(get_db)):

    fee = db.query(HDFCFee).filter(HDFCFee.id == id).first()

    if not fee:
        raise HTTPException(status_code=404, detail="Not found")

    db.delete(fee)
    db.commit()

    return {"message": "Deleted"}

@app.delete("/fees/sbi/{id}")
def delete_sbi_fee(id: int, db: Session = Depends(get_db)):

    fee = db.query(SBIFee).filter(SBIFee.id == id).first()

    if not fee:
        raise HTTPException(status_code=404, detail="Not found")

    db.delete(fee)
    db.commit()

    return {"message": "Deleted"}


@app.get("/fees/sbi", response_model=List[schemas.SBIFeeResponse])
def get_sbi_fees(db: Session = Depends(get_db)):

    try:
        SBIFee.__table__.create(bind=engine, checkfirst=True)
    except Exception:
        pass

    try:
        fees = db.query(SBIFee)\
            .order_by(SBIFee.id.desc())\
            .limit(1000)\
            .all()
        return fees
    except Exception:
        logger.exception("Error querying SBI fees")
        return []

from fastapi import HTTPException
from sqlalchemy.orm import Session
from fastapi import Depends

import schemas
import crud


@app.put("/fees/hdfc/update/{fee_id}")
def update_hdfc_fee(
    fee_id: int,
    data: schemas.FeeUpdate,
    db: Session = Depends(get_db)
):

    updated = crud.update_hdfc_fee(
        db,
        fee_id,
        data.dict(exclude_unset=True)
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Fee record not found"
        )

    return {
        "message": "HDFC fee updated",
        "id": updated.id
    }


@app.put("/fees/sbi/update/{fee_id}")
def update_sbi_fee(
    fee_id: int,
    data: schemas.FeeUpdate,
    db: Session = Depends(get_db)
):

    updated = crud.update_sbi_fee(
        db,
        fee_id,
        data.dict(exclude_unset=True)
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Fee record not found"
        )

    return {
        "message": "SBI fee updated",
        "id": updated.id
    }

ADMIN_PASSWORD = "admin123"


@app.get("/fee-structure")
def get_fee_structure(db: Session = Depends(get_db)):

    result = db.execute(text("SELECT * FROM fee_structure LIMIT 1")).mappings().fetchone()

    if not result:
        return {
            "application_fee": 0,
            "admission_fee": 0,
            "room_rent": 0,
            "establishment_charges": 0,
            "caution_deposit": 0,
            "mess_advance": 0
        }

    return {
        "application_fee": result["application_fee"],
        "admission_fee": result["admission_fee"],
        "room_rent": result["room_rent"],
        "establishment_charges": result["establishment_charges"],
        "caution_deposit": result["caution_deposit"],
        "mess_advance": result["mess_advance"]
    }

@app.put("/fee-structure/update")
def update_fee_structure(data: dict, db: Session = Depends(get_db)):

    if data.get("password") != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Wrong password")

    db.execute(
        text("""
        UPDATE fee_structure SET
        application_fee = :application_fee,
        admission_fee = :admission_fee,
        room_rent = :room_rent,
        establishment_charges = :establishment_charges,
        caution_deposit = :caution_deposit,
        mess_advance = :mess_advance
        WHERE id = 1
        """),
        {
            "application_fee": data["application_fee"],
            "admission_fee": data["admission_fee"],
            "room_rent": data["room_rent"],
            "establishment_charges": data["establishment_charges"],
            "caution_deposit": data["caution_deposit"],
            "mess_advance": data["mess_advance"]
        }
    )

    db.commit()

    return {"status": "updated"}


@app.post("/verify-admin-password")
def verify_admin_password(data: dict):

    if data.get("password") != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Wrong password")

    return {"status": "ok"}

from models import UnknownPayment

@app.get("/fees/unknown")
def get_unknown_payments(db: Session = Depends(get_db)):

    payments = db.query(UnknownPayment)\
        .order_by(UnknownPayment.id.desc())\
        .all()

    return payments

from models import UploadError

@app.get("/upload/errors")
def get_upload_errors(db: Session = Depends(get_db)):

    errors = db.query(UploadError)\
        .order_by(UploadError.created_at.desc())\
        .limit(500)\
        .all()

    return errors

@app.post("/fees/sbi/upload")
def upload_sbi_fee(file: UploadFile = File(...), db: Session = Depends(get_db)):

    try:
        excel = pd.ExcelFile(BytesIO(file.file.read()))
    except:
        raise HTTPException(status_code=400, detail="Invalid Excel")

    inserted = 0
    skipped = 0

    for sheet in excel.sheet_names:

        df_raw = pd.read_excel(excel, sheet_name=sheet, header=None)

        header_row = None

        # Detect header row exactly like HDFC
        for i in range(len(df_raw)):
            row = [str(x).strip().upper() for x in df_raw.iloc[i].tolist()]

            if any("REG" in c for c in row) and any("AMOUNT" in c for c in row):
                header_row = i
                break

        if header_row is None:
            continue

        df = pd.read_excel(excel, sheet_name=sheet, header=header_row)

        df.columns = [str(c).strip().upper() for c in df.columns]

        if "DATE" in df.columns:
            df["DATE"] = pd.to_datetime(
                df["DATE"],
                errors="coerce",
                format="mixed"
            )

        df = df.astype(object).where(pd.notnull(df), None)

        for index, row in df.iterrows():

            cheque = str(row.get("CHEQUE NUMBER")).strip()

            if not cheque or cheque.lower() == "nan":
                continue

            exists = db.query(SBIFee).filter(
                SBIFee.cheque_number == cheque
            ).first()

            if exists:

                skipped += 1

                err = UploadError(
                    bank="SBI",
                    sheet_name=sheet,
                    row_number=index + 2,
                    voucher=cheque,
                    regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                    student_name=str(row.get("STUDENT NAME")),
                    amount=row.get("AMOUNT"),
                    reason="Duplicate cheque"
                )

                db.add(err)

                continue

            date_value = row.get("DATE")

            if isinstance(date_value, pd.Timestamp):
                date_value = date_value.to_pydatetime()

            fee = SBIFee(
                date=date_value,
                regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                student_name=str(row.get("STUDENT NAME") or "").replace("\xa0","").strip(),
                fee_type=str(row.get("TYPE")),
                payment_mode=str(row.get("PAYMENT MODE")),
                cheque_number=cheque,
                amount=row.get("AMOUNT")
            )

            db.add(fee)

            try:

                matched = crud.match_fee_record(db, fee, bank="SBI")

                if not matched:

                    unknown = UnknownPayment(
                        regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                        student_name=str(row.get("STUDENT NAME")),
                        amount=row.get("AMOUNT"),
                        bank="SBI"
                    )

                    db.add(unknown)

                    err = UploadError(
                        bank="SBI",
                        sheet_name=sheet,
                        row_number=index + 2,
                        voucher=cheque,
                        regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                        student_name=str(row.get("STUDENT NAME")),
                        amount=row.get("AMOUNT"),
                        reason="Student not found"
                    )

                    db.add(err)

                    skipped += 1

            except Exception as e:

                err = UploadError(
                    bank="SBI",
                    sheet_name=sheet,
                    row_number=index + 2,
                    voucher=cheque,
                    regno=str(row.get("REG.NO") or "").replace("\xa0","").strip().upper(),
                    student_name=str(row.get("STUDENT NAME")),
                    amount=row.get("AMOUNT"),
                    reason=str(e)
                )

                db.add(err)

                skipped += 1

            inserted += 1

    db.commit()

    return {
        "inserted": inserted,
        "skipped": skipped
    }
    
from sqlalchemy import func, text

from sqlalchemy import func

from sqlalchemy import func, text
from models import Student, StudentFeeLedger, HostelValue, UnknownPayment

@app.get("/dashboard-stats")
def get_dashboard_stats(db: Session = Depends(get_db)):

    # Total students
    total_students = db.query(func.count(Student.regno)).scalar() or 0

    # Total fees collected (use total_paid column — this is correct in your model)
    total_fees_collected = db.query(
        func.sum(StudentFeeLedger.total_paid)
    ).scalar() or 0

    # Total hostel expenses
    total_expenses = db.query(
        func.sum(HostelValue.amount)
    ).scalar() or 0

    # Unknown payments count
    unknown_payments = db.query(
        func.count(UnknownPayment.id)
    ).scalar() or 0

    # Expected total fees (you use raw SQL table fee_structure)
    result = db.execute(text("SELECT * FROM fee_structure LIMIT 1")).mappings().fetchone()

    if result:
        expected_total = (
            (result["application_fee"] or 0) +
            (result["admission_fee"] or 0) +
            (result["room_rent"] or 0) +
            (result["establishment_charges"] or 0) +
            (result["caution_deposit"] or 0) +
            (result["mess_advance"] or 0)
        )
    else:
        expected_total = 0

    pending_fees = expected_total - total_fees_collected

    return {
        "totalStudents": total_students,
        "totalExpenses": total_expenses,
        "totalFeesCollected": total_fees_collected,
        "pendingFees": pending_fees,
        "unknownPayments": unknown_payments
    }


from datetime import datetime, timedelta
from fastapi import Query, HTTPException

def parse_date(date_val):
    if not date_val:
        return None

    if isinstance(date_val, str):
        try:
            # full date
            return datetime.fromisoformat(date_val)
        except:
            pass

        try:
            # YYYY-MM
            return datetime.strptime(date_val, "%Y-%m")
        except:
            pass

        try:
            # YYYY
            return datetime.strptime(date_val, "%Y")
        except:
            pass

    return date_val

from datetime import datetime, timedelta
from fastapi import Query, HTTPException, Depends

@app.get("/fee-stats")
def get_fee_stats(
    type: str = Query(...),  # daily | monthly | yearly
    regnos: str = None,
    from_date: str = Query(None),
    to_date: str = Query(None),
    db: Session = Depends(get_db)
):
    try:
        print("TYPE:", type)
        print("REGNOS RAW:", regnos)
        print("FROM:", from_date)
        print("TO:", to_date)
        hdfc = db.query(
            models.HDFCFee.date,
            models.HDFCFee.amount,
            models.HDFCFee.regno
        )

        sbi = db.query(
            models.SBIFee.date,
            models.SBIFee.amount,
            models.SBIFee.regno
        )

        # ✅ MULTI STUDENT FILTER
        if regnos:
            regno_list = [r.strip().lower() for r in regnos.split(",")]

            hdfc = hdfc.filter(
                func.lower(func.trim(models.HDFCFee.regno)).in_(regno_list)
            )

            sbi = sbi.filter(
                func.lower(func.trim(models.SBIFee.regno)).in_(regno_list)
            )

        data = list(hdfc.all()) + list(sbi.all())
        print("TOTAL ROWS AFTER DB FILTER:", len(data))

        for r in data[:10]:
            print("DB ROW:", r.regno, r.date, r.amount)

        result = {}

        now = datetime.now()
        last_30_days = now - timedelta(days=30)

        # ✅ PARSE ONCE (IMPORTANT)
        from_dt = parse_date(from_date) if from_date else None
        to_dt = parse_date(to_date) if to_date else None

        for row in data:

            dt = parse_date(row.date)

            if not dt:
                continue

            # ================= RANGE FILTER =================
            if type == "daily":
                if from_dt and dt < from_dt:
                    continue
                if to_dt and dt > to_dt:
                    continue

            elif type == "monthly":
                ym = dt.strftime("%Y-%m")

                if from_date and ym < from_date:
                    continue
                if to_date and ym > to_date:
                    continue

            elif type == "yearly":
                y = dt.strftime("%Y")

                if from_date and y < from_date:
                    continue
                if to_date and y > to_date:
                    continue

            # ================= DAILY =================
            if type == "daily":

                if not from_dt and not to_dt and dt < last_30_days:
                    continue

                key = dt.strftime("%Y-%m-%d")

            # ================= MONTHLY =================
            elif type == "monthly":
                key = dt.strftime("%Y-%m")

            # ================= YEARLY =================
            elif type == "yearly":
                key = dt.strftime("%Y")

            else:
                continue

            result[key] = result.get(key, 0) + float(row.amount or 0)

        return [
            {"period": k, "amount": v}
            for k, v in sorted(result.items())
        ]

    except Exception as e:
        print("Stats Error:", e)
        raise HTTPException(status_code=500, detail="Stats failed")
    

@app.get("/fee-details")
def get_fee_details(
    type: str,
    regnos: str = None,
    from_date: str = Query(None),
    to_date: str = Query(None),
    db: Session = Depends(get_db)
):
    try:

        hdfc = db.query(models.HDFCFee)
        sbi = db.query(models.SBIFee)

        if regnos:
            regno_list = [r.strip().lower() for r in regnos.split(",")]

            hdfc = hdfc.filter(
                func.lower(func.trim(models.HDFCFee.regno)).in_(regno_list)
            )

            sbi = sbi.filter(
                func.lower(func.trim(models.SBIFee.regno)).in_(regno_list)
            )

        data = list(hdfc.all()) + list(sbi.all())

        result = []

        from_dt = parse_date(from_date) if from_date else None
        to_dt = parse_date(to_date) if to_date else None

        for row in data:

            dt = parse_date(row.date)

            if not dt:
                continue

            # ================= RANGE FILTER =================
            if type == "daily":
                if from_dt and dt < from_dt:
                    continue
                if to_dt and dt > to_dt:
                    continue

            elif type == "monthly":
                ym = dt.strftime("%Y-%m")

                if from_date and ym < from_date:
                    continue
                if to_date and ym > to_date:
                    continue

            elif type == "yearly":
                y = dt.strftime("%Y")

                if from_date and y < from_date:
                    continue
                if to_date and y > to_date:
                    continue

            result.append({
                "date": dt.strftime("%Y-%m-%d"),
                "regno": row.regno,
                "amount": float(row.amount or 0),
                "type": getattr(row, "fee_type", ""),
                "mode": getattr(row, "payment_mode", "")
            })

        return result

    except Exception as e:
        print("Details Error:", e)
        raise HTTPException(status_code=500, detail="Details failed")