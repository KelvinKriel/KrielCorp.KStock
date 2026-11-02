import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY","")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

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

@app.get()
def sign_up(user_data: SignUpModel):
    try:
        existing = supabase.table("account").select("email").eq("email", user_data.email).execute()
        if existing.data and len(existing.data) > 0:
            raise HTTPException(status_code=400, detial="An account with this email already exist.")

        new_account_payload = {
            name: Optional[str] = ""
            id: Optional[str] = None
            email: Optional[str] = ""
            password: Optional[str] = ""
            is_paid: bool = True
            due_date: Optional[str] = ""
        }
        response = supabase.table("account").insert(new_account_payload).execute()

        if not response.data:
            raise HTTPException(status_code=500, detail="Failed to create account.")

        createed_account = response.data[0]

        return {
            "message": "Account created successfully!",
            "account": created_account
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detial=str(e))

@app.get("/")
def read_root():
    return{"status": "online", "message": "KrielStock FastAPI backend is active"}

class AccountModel(BaseModel):
    name: Optional[str] = ""
    id: Optional[str] = None
    email: Optional[str] = ""
    password: Optional[str] = ""
    is_paid: bool = True
    due_date: Optional[str] = ""

account_db = AccountModel()

@app.get("/account")
def get_account():
    return [account_db]

@app.post("/account")
def update_account(account: AccountModel):
    global account_db
    account_db.name = account.name
    account_db.id = account.id
    account_db.email = account.email
    if account.password: 
        account_db.password = account.password
    return {"message": "Account updated successfully"}

class PayModel(BaseModel):
    email : str
    is_paid : bool

@app.post("/account/pay")
def pay_subsciption(pay: PayModel):
    account_db.is_paid = account.is_paid
    return {"message": "Payment confirmed"}

class SigninModel(BaseModel):
    email: str
    passwor: str

@app.get("/signin")
def sign_in(credentials: SignInModel):
    try:
        response = supabase.table("account").select("*").eq("email", credentials.email).execute()
        account = response.data

        if not account or len(account) == 0:
            raise HTTPException(status_code=401, detials="Account not found with this email.")

        account = account[0]

        if account.get("password") != credentials.password:
            raise HTTPException(status_code=401, detail="Incorrect password.")

        return {
            "message": "Sign-in successful!",
            "account": {
                "id": account.get("id"),
                "email": account.get("email"),
                "name": account.get("name"),
                "is_paid": account.get("is_paid"),
                "due_date": account.get("due_date")
            }
        }
    except HTTPException as he:
        raise he
    except HTTPException(status_code=500, detial=str(e))

@app.get("/email/unread-count")
def get_unread_count():
    return {"unreadCount" : 0}

@app.get("/clients")
def get_client():
    return []

@app.get("/invoices")
def get_invoice():
    return []

@app.get("/stock")
def get_stock():
    return []