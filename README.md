# 🚌 BusBuddy AI – Smart Bus Booking & Tracking System

BusBuddy AI is a smart bus booking and management platform designed to make public transportation easier, faster, and more convenient. Users can search for buses, book seats, manage tickets, and track buses in real time.

The platform combines modern web technologies with AI-based features to improve the passenger travel experience.

## ✨ Features

### 👤 User Features
- User registration and login
- Browse available bus routes
- Search for buses
- View route and journey details
- Book bus seats
- Manage bookings
- Generate QR-code tickets
- Track buses in real time
- View estimated arrival information

### 🚌 Bus Tracking
- Live GPS location tracking
- Real-time location updates using Socket.IO
- Interactive map integration
- Bus movement information
- GPS connection status

### 🤖 AI-Based Features
- AI-based ETA prediction
- Smart route recommendation
- AI travel assistance *(planned)*

### 🔐 Authentication & Security
- JWT-based authentication
- Role-based access control
- Protected API routes
- Secure password handling

## 🛠️ Technologies Used

### Frontend
- React.js
- JavaScript
- CSS
- React Router
- Socket.IO Client
- Leaflet Maps

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- Socket.IO
- JSON Web Token (JWT)

### Other Technologies
- QR Code Generation
- PDF Ticket Generation
- Git and GitHub

## 📁 Project Structure

```text
BusBuddy-AI/
│
├── client/                 # React frontend
│   ├── public/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── services/
│       └── ...
│
├── server/                 # Node.js backend
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── config/
│   └── ...
│
├── .gitignore
└── README.md
```

*The structure above is a general overview; actual folders may differ.*

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/kaushalyadav4644/BusBuddy-AI.git
```

### 2. Open the Project

```bash
cd BusBuddy-AI
```

### 3. Setup Backend

```bash
cd server
npm install
```

Create a `.env` file inside the `server` folder:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Add any other environment variables required by your project.

Start the backend:

```bash
npm run dev
```

### 4. Setup Frontend

Open another terminal:

```bash
cd client
npm install
```

Create a frontend `.env` file if your application requires one:

```env
VITE_API_URL=http://localhost:5000
```

Use the actual environment variable name expected by your frontend.

Start the frontend:

```bash
npm run dev
```

## 🔑 Environment Variables

Never upload real passwords, API keys, database credentials, or JWT secrets to GitHub.

Use `.env.example` files to document the required variables without exposing their values.

## 🚀 Future Improvements

- [ ] Advanced AI-based ETA prediction
- [ ] Traffic-aware arrival predictions
- [ ] AI-powered travel assistant
- [ ] Smart route optimization
- [ ] Online payment integration
- [ ] Push notifications
- [ ] Mobile application

## 🎯 Project Goal

The goal of BusBuddy AI is to modernize bus transportation by combining online booking, real-time tracking, digital tickets, and intelligent travel assistance in one platform.

## 👨‍💻 Developer

**Kaushal Yadav**

GitHub: https://github.com/kaushalyadav4644

## 📄 License

This project is developed for educational and demonstration purposes. Add a license if you intend to distribute it under specific open-source terms.
