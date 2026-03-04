from pydantic import BaseModel, EmailStr
from typing import List, Optional


class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class User(BaseModel):
    id: int
    username: str
    email: EmailStr

    model_config = {
        "from_attributes": True
    }



# Hostel expense schemas (skeleton)
class HostelExpenseItemBase(BaseModel):
    id: Optional[int]
    field_name: str
    amount: float


class HostelExpenseItemCreate(BaseModel):
    field_name: str
    amount: float


class HostelExpenseBase(BaseModel):
    month: str  # e.g. "2025-02"
    opening_stock: float


class HostelExpenseCreate(HostelExpenseBase):
    items: List[HostelExpenseItemCreate]


class HostelExpenseResponse(HostelExpenseBase):
    id: int
    items: List[HostelExpenseItemBase]

    model_config = {
        "from_attributes": True
    }

class ExpenseBase(BaseModel):
    item_name: str
    amount: float

class ExpenseResponse(ExpenseBase):
    id: int

    model_config = {
        "from_attributes": True
    }

class HostelMonthResponse(BaseModel):
    id: int
    month_label: str
    expenses: List[ExpenseResponse]

    model_config = {
        "from_attributes": True
    }
    
class HostelValueUpdate(BaseModel):
    amount: float

    model_config = {
        "from_attributes": True
    }
    

from pydantic import BaseModel
from typing import Union

class HostelValueUpdate(BaseModel):
    item_name: str
    month: str
    value: Union[int, float]


class StudentResponse(BaseModel):

    regno: str
    htno: str
    sname: str
    sex: str
    caste: str
    scellno: str
    email: str

    class Config:
        orm_mode = True


from typing import Optional

class HDFCFeeResponse(BaseModel):
    id: int
    date: Optional[str]
    ay: Optional[str]
    regno: Optional[str]
    student_name: Optional[str]
    class_name: Optional[str]
    voucher_number: Optional[str]
    fee_type: Optional[str]
    payment_mode: Optional[str]
    cheque_number: Optional[str]
    amount: Optional[float]

    class Config:
        from_attributes = True


from datetime import datetime
from typing import Optional

class SBIFeeResponse(BaseModel):
    id: int
    date: Optional[datetime]
    ay: Optional[str]
    regno: Optional[str]
    student_name: Optional[str]
    class_name: Optional[str]
    voucher_number: Optional[str]
    fee_type: Optional[str]
    payment_mode: Optional[str]
    cheque_number: Optional[str]
    amount: Optional[float]

    class Config:
        from_attributes = True

from pydantic import BaseModel
from typing import Optional


from pydantic import BaseModel
from typing import Optional


class FeeUpdate(BaseModel):

    date: Optional[str] = None
    regno: Optional[str] = None
    student_name: Optional[str] = None
    class_name: Optional[str] = None
    voucher_number: Optional[str] = None
    fee_type: Optional[str] = None
    payment_mode: Optional[str] = None
    amount: Optional[float] = None

class StudentFeeLedgerResponse(BaseModel):
    id: int
    regno: str
    student_name: str

    application_fee_paid: float
    admission_fee_paid: float
    room_rent_paid: float
    establishment_charges_paid: float
    caution_deposit_paid: float
    mess_advance_paid: float

    total_paid: float

    class Config:
        orm_mode = True
        
class UnknownPaymentResponse(BaseModel):
    id: int
    regno: str | None
    student_name: str | None
    amount: float
    bank: str

    class Config:
        orm_mode = True