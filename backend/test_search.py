from app.db.session import SessionLocal
from app.models.user import User
from sqlalchemy import func, or_, select, and_

db = SessionLocal()
test_queries = ['rabby', 'rabby khan', '@rabby70', 'khan', 'Test User', '@testuser1']

for raw_q in test_queries:
    clean_q = raw_q.lstrip('@').strip().lower()
    terms = clean_q.split()
    conditions = [
        func.lower(User.username).contains(clean_q),
        func.lower(User.first_name).contains(clean_q),
        func.lower(User.last_name).contains(clean_q),
        func.lower(func.coalesce(User.email, '')).contains(clean_q),
        func.lower(func.coalesce(User.nickname, '')).contains(clean_q),
        func.lower(func.concat(User.first_name, ' ', User.last_name)).contains(clean_q),
    ]
    if len(terms) > 1:
        term_conds = [
            or_(
                func.lower(User.username).contains(t),
                func.lower(User.first_name).contains(t),
                func.lower(User.last_name).contains(t),
            ) for t in terms
        ]
        conditions.append(and_(*term_conds))

    matched = db.scalars(select(User).where(or_(*conditions))).all()
    print(f'Query "{raw_q}" matched: {[u.username for u in matched]}')
db.close()
