from sqlalchemy.orm import Session
import models
from auth import hash_password
from typing import List
from sqlalchemy import delete
from datetime import datetime


def create_or_replace_hostel_expense(db: Session, month: str, opening_stock: float, items: List[dict]):
    """Create or replace a HostelExpense for a given month.

    If a record for the month exists it will be replaced (items removed and new ones added).
    """
    existing = db.query(models.HostelExpense).filter(models.HostelExpense.month == month).first()
    if existing:
        # delete existing items
        db.query(models.HostelExpenseItem).filter(models.HostelExpenseItem.expense_id == existing.id).delete(synchronize_session=False)
        db.flush()
        existing.opening_stock = opening_stock
        # add new items
        for it in items:
            item = models.HostelExpenseItem(expense_id=existing.id, field_name=it.get('field_name'), amount=it.get('amount', 0.0))
            db.add(item)
        db.commit()
        db.refresh(existing)
        return existing

    expense = models.HostelExpense(month=month, opening_stock=opening_stock)
    db.add(expense)
    db.flush()  # ensure expense.id is available

    for it in items:
        item = models.HostelExpenseItem(expense_id=expense.id, field_name=it.get('field_name'), amount=it.get('amount', 0.0))
        db.add(item)

    db.commit()
    db.refresh(expense)
    return expense


def get_hostel_expenses(db: Session, limit: int = 12, offset: int = 0):
    # return most recent months ordered by created_at desc
    return db.query(models.HostelExpense).order_by(models.HostelExpense.created_at.desc()).offset(offset).limit(limit).all()


def get_hostel_expense_by_month(db: Session, month: str):
    return db.query(models.HostelExpense).filter(models.HostelExpense.month == month).first()


def update_hostel_item_amount(db: Session, item_id: int, amount: float):
    item = db.query(models.HostelExpenseItem).filter(models.HostelExpenseItem.id == item_id).first()
    if not item:
        return None
    item.amount = amount
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def add_item_to_month(db: Session, month: str, field_name: str, amount: float):
    """Add or update a HostelValue for given month label and item name.

    month: month label (e.g., 'FEB-2025')
    field_name: the hostel item name
    amount: numeric amount
    Returns the HostelValue object or None if month not found.
    """
    # find month
    month_obj = db.query(models.HostelMonth).filter_by(label=month).first()
    if not month_obj:
        return None

    # find or create item
    item = db.query(models.HostelItem).filter_by(name=field_name).first()
    if not item:
        item = models.HostelItem(name=field_name)
        db.add(item)
        db.commit()
        db.refresh(item)

    # find or create value
    value = db.query(models.HostelValue).filter_by(month_id=month_obj.id, item_id=item.id).first()
    if value:
        value.amount = amount
    else:
        value = models.HostelValue(month_id=month_obj.id, item_id=item.id, amount=amount)
        db.add(value)

    db.commit()
    db.refresh(value)
    return value

def create_user(db: Session, user):
    db_user = models.User(
        username=user.username,
        email=user.email,
        hashed_password=hash_password(user.password)
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def get_user_by_username(db: Session, username: str):
    return db.query(models.User).filter(models.User.username == username).first()

from sqlalchemy.orm import Session
import models


def update_hdfc_fee(db: Session, fee_id: int, update_data: dict):

    fee = db.query(models.HDFCFee).filter(
        models.HDFCFee.id == fee_id
    ).first()

    if not fee:
        return None

    for key, value in update_data.items():
        setattr(fee, key, value)

    db.commit()
    db.refresh(fee)

    return fee



def update_sbi_fee(db: Session, fee_id: int, update_data: dict):

    fee = db.query(models.SBIFee).filter(
        models.SBIFee.id == fee_id
    ).first()

    if not fee:
        return None

    for key, value in update_data.items():
        setattr(fee, key, value)

    db.commit()
    db.refresh(fee)

    return fee

def update_ledger(db: Session, regno: str, fee_type: str, amount: float):

    ledger = db.query(models.StudentFeeLedger).filter(
        models.StudentFeeLedger.regno == regno
    ).first()

    if not ledger:
        return "unknown_student"

    fee_type_lower = (fee_type or "").lower()
    amount = float(amount or 0)

    # -------------------------
    # Update specific fee field
    # -------------------------

    if "application" in fee_type_lower:
        ledger.application_fee_paid = (ledger.application_fee_paid or 0) + amount

    elif "admission" in fee_type_lower:
        ledger.admission_fee_paid = (ledger.admission_fee_paid or 0) + amount

    elif "room" in fee_type_lower:
        ledger.room_rent_paid = (ledger.room_rent_paid or 0) + amount

    elif "establishment" in fee_type_lower:
        ledger.establishment_charges_paid = (ledger.establishment_charges_paid or 0) + amount

    elif "caution" in fee_type_lower:
        ledger.caution_deposit_paid = (ledger.caution_deposit_paid or 0) + amount

    elif "mess" in fee_type_lower:
        ledger.mess_advance_paid = (ledger.mess_advance_paid or 0) + amount

    # -------------------------
    # Update total
    # -------------------------

    ledger.total_paid = (ledger.total_paid or 0) + amount

    db.commit()

    return "matched"


from datetime import datetime

def create_unknown_payment(
    db,
    regno,
    student_name,
    amount,
    bank,
    source,
    reason="no matching student"
):

    up = models.UnknownPayment(
        regno=regno,
        student_name=student_name,
        amount=amount,
        bank=bank,
        source_file=source,
        reason=reason,
        created_at=datetime.utcnow()
    )

    db.add(up)
    db.commit()

    return up


def match_fee_record(db: Session, fee_obj, bank="unknown"):

    regno = (getattr(fee_obj, "regno", "") or "").replace("\xa0", "").strip().upper()
    student_name = (getattr(fee_obj, "student_name", "") or "").replace("\xa0", "").strip().upper()

    amount = float(getattr(fee_obj, "amount", 0) or 0)
    fee_type = getattr(fee_obj, "fee_type", "") or ""

    source = getattr(fee_obj, "voucher_number", None) or getattr(
        fee_obj, "cheque_number", None
    )

    print("----------- MATCH ATTEMPT -----------")
    print("Excel REGNO:", regno)
    print("Excel NAME:", student_name)
    print("Amount:", amount)
    print("Fee Type:", fee_type)

    if amount == 0:
        print("Amount is zero, skipping")
        return "skipped"

    # -------------------------
    # MATCH BY REGNO (exact match)
    # -------------------------

    ledger = db.query(models.StudentFeeLedger).filter(
        models.StudentFeeLedger.regno == regno
    ).first()

    if ledger:
        print("MATCH FOUND BY REGNO:", ledger.regno)

        update_ledger(db, ledger.regno, fee_type, amount)

        return "matched"

    # -------------------------
    # MATCH BY NAME
    # -------------------------

    ledger = db.query(models.StudentFeeLedger).filter(
        models.StudentFeeLedger.student_name.ilike(f"%{student_name}%")
    ).first()

    if ledger:
        print("MATCH FOUND BY NAME:", ledger.student_name)

        update_ledger(db, ledger.regno, fee_type, amount)

        return "matched"

    # -------------------------
    # UNKNOWN PAYMENT
    # -------------------------

    print("NO MATCH FOUND → UNKNOWN PAYMENT")

    create_unknown_payment(
        db,
        regno,
        student_name,
        amount,
        bank,
        source,
        reason="no matching student"
    )

    return "unknown"
