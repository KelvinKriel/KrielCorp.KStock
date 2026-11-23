import os
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")
supabase = None

if SUPABASE_URL and SUPABASE_KEY:
    from supabase import create_client

    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SignUpModel(BaseModel):
    name: Optional[str] = ""
    email: Optional[str] = ""
    password: Optional[str] = ""
    is_paid: bool = True
    due_date: Optional[str] = ""


class AccountModel(BaseModel):
    name: Optional[str] = ""
    id: Optional[str] = None
    email: Optional[str] = ""
    password: Optional[str] = ""
    is_paid: bool = True
    due_date: Optional[str] = ""


class PayModel(BaseModel):
    email: str
    is_paid: bool


class SigninModel(BaseModel):
    email: str
    password: str


account_db = AccountModel()


def require_supabase():
    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Backend Supabase credentials are not configured.",
        )


@app.post("/signup")
def sign_up(user_data: SignUpModel):
    require_supabase()
    try:
        existing = (
            supabase.table("account")
            .select("email")
            .eq("email", user_data.email)
            .execute()
        )
        if existing.data:
            raise HTTPException(
                status_code=400,
                detail="An account with this email already exists.",
            )

        new_account_payload = {
            "name": user_data.name,
            "email": user_data.email,
            "password": user_data.password,
            "is_paid": user_data.is_paid,
            "due_date": user_data.due_date,
        }
        response = supabase.table("account").insert(new_account_payload).execute()
        if not response.data:
            raise HTTPException(status_code=500, detail="Failed to create account.")

        created_account = response.data[0]
        return {
            "message": "Account created successfully!",
            "account": created_account,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/")
def read_root():
    return {"status": "online", "message": "KrielStock FastAPI backend is active"}


@app.get("/account")
def get_account():
    return [account_db]


@app.post("/account")
def update_account(account: AccountModel):
    global account_db
    account_db = account
    return {"message": "Account updated successfully"}


@app.post("/account/pay")
def pay_subscription(pay: PayModel):
    account_db.is_paid = pay.is_paid
    return {"message": "Payment confirmed"}


@app.post("/signin")
def sign_in(credentials: SigninModel):
    require_supabase()
    try:
        response = (
            supabase.table("account")
            .select("*")
            .eq("email", credentials.email)
            .execute()
        )
        if not response.data:
            raise HTTPException(status_code=401, detail="Account not found with this email.")

        account = response.data[0]
        if account.get("password") != credentials.password:
            raise HTTPException(status_code=401, detail="Incorrect password.")

        return {
            "message": "Sign-in successful!",
            "account": {
                "id": account.get("id"),
                "email": account.get("email"),
                "name": account.get("name"),
                "is_paid": account.get("is_paid"),
                "due_date": account.get("due_date"),
            },
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/email/unread-count")
def get_unread_count():
    return {"unreadCount": 0}


@app.get("/clients")
def get_client():
    return []


@app.get("/invoices")
def get_invoice():
    return []


@app.get("/stock")
def get_stock():
    return []
