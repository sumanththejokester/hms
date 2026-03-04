from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True)
    email = Column(String, unique=True)
    hashed_password = Column(String)


class HostelMonth(Base):
    __tablename__ = "hostel_months"

    id = Column(Integer, primary_key=True, index=True)
    month_name = Column(String)
    year = Column(Integer)
    label = Column(String, unique=True, index=True)


class HostelItem(Base):
    __tablename__ = "hostel_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)



class HostelValue(Base):
    __tablename__ = "hostel_values"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("hostel_items.id"))
    month_id = Column(Integer, ForeignKey("hostel_months.id"))
    amount = Column(Float)
    

class Student(Base):
    __tablename__ = "students"

    regno = Column(String, primary_key=True, index=True)

    rno = Column(Integer)
    rank = Column(String)
    htno = Column(String)

    doa = Column(String)
    dob = Column(String)

    sname = Column(String)
    sex = Column(String)

    fname = Column(String)
    mname = Column(String)

    add1 = Column(String)
    add2 = Column(String)
    add3 = Column(String)

    pin = Column(String)

    scellno = Column(String)
    pcellno = Column(String)

    occupation = Column(String)
    income = Column(String)

    caste = Column(String)

    tenth = Column(Float)
    yop = Column(String)

    inter = Column(Float)
    inter_yop = Column(String)

    fee = Column(Float)
    splfee = Column(Float)

    email = Column(String)
    aadhaar = Column(String)

class HDFCFee(Base):
    __tablename__ = "hdfc_fees"

    id = Column(Integer, primary_key=True, index=True)

    date = Column(String)
    ay = Column(String)

    regno = Column(String, index=True)

    student_name = Column(String)
    class_name = Column(String)

    voucher_number = Column(String)

    fee_type = Column(String)

    payment_mode = Column(String)
    cheque_number = Column(String)

    amount = Column(Float)

class SBIFee(Base):

    __tablename__ = "sbi_fees"

    id = Column(Integer, primary_key=True, index=True)

    date = Column(DateTime, nullable=True)

    ay = Column(String, nullable=True)

    regno = Column(String, nullable=True)

    student_name = Column(String, nullable=True)

    class_name = Column(String, nullable=True)

    voucher_number = Column(String, nullable=True)

    fee_type = Column(String, nullable=True)

    payment_mode = Column(String, nullable=True)

    cheque_number = Column(String, nullable=True)

    amount = Column(Float, nullable=True)

class StudentFeeLedger(Base):
    __tablename__ = "student_fee_ledger"

    id = Column(Integer, primary_key=True, index=True)

    regno = Column(String)
    student_name = Column(String)

    application_fee_paid = Column(Float, default=0)
    admission_fee_paid = Column(Float, default=0)
    room_rent_paid = Column(Float, default=0)
    establishment_charges_paid = Column(Float, default=0)
    caution_deposit_paid = Column(Float, default=0)
    mess_advance_paid = Column(Float, default=0)

    total_paid = Column(Float, default=0)
    
    
from sqlalchemy import Column, Integer, String, Float, DateTime
from datetime import datetime

class UnknownPayment(Base):

    __tablename__ = "unknown_payments"

    id = Column(Integer, primary_key=True)

    regno = Column(String)
    student_name = Column(String)
    amount = Column(Float)

    bank = Column(String)

    source_file = Column(String)
    reason = Column(String)

    created_at = Column(DateTime, default=datetime.utcnow)
    

class UploadError(Base):
    __tablename__ = "upload_errors"

    id = Column(Integer, primary_key=True, index=True)

    bank = Column(String)
    sheet_name = Column(String)

    row_number = Column(Integer)

    voucher = Column(String)

    regno = Column(String)
    student_name = Column(String)

    amount = Column(Float)

    reason = Column(String)

    created_at = Column(DateTime, default=datetime.utcnow)