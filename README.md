# 🌿 Brotify — Sistema de Gestión para Fincas Cafeteras

<div align="center">

**Plataforma IoT + IA para el monitoreo inteligente de cultivos de café en Colombia**

![Estado](https://img.shields.io/badge/Estado-En%20Desarrollo-green)
![Stack](https://img.shields.io/badge/Stack-Node.js%20%2B%20React-blue)
![DB](https://img.shields.io/badge/Base%20de%20Datos-SQLite%20%2B%20Prisma-lightgrey)

</div>

---

## 📋 Descripción

Brotify es una aplicación web progresiva (PWA) diseñada para ayudar a los caficultores colombianos a gestionar sus fincas de manera inteligente. Combina monitoreo ambiental IoT (sensores ESP32), inteligencia artificial (Google Gemini) y gestión administrativa en una sola plataforma.

### Funcionalidades principales

| Módulo | Descripción |
|--------|-------------|
| 🌡️ **Monitoreo IoT** | Recibe datos de temperatura, humedad y precipitación en tiempo real |
| 🤖 **Agro IA** | Genera recomendaciones agronómicas basadas en condiciones climáticas reales |
| 👥 **Gestión de Trabajadores** | Invitaciones por código, gestión de actividades y pagos |
| 📊 **Dashboard** | Gráficas de tendencias, alertas y métricas de producción |
| 💰 **Pagos** | Cálculo automático de pagos por hora o por kg de café recolectado |
| 📱 **PWA** | Instalable como app móvil en Android e iOS |

---

## 🏗️ Arquitectura del Sistema

```
brotify/
├── backend/                # API REST (Node.js + Express + Prisma)
│   ├── index.js            # Punto de entrada del servidor
│   ├── prisma/             # Esquema de base de datos (SQLite)
│   ├── routes/             # Endpoints de la API
│   │   ├── auth.js         # Autenticación y gestión de usuarios
│   │   ├── farm.js         # Gestión de fincas y sensores
│   │   ├── iot.js          # Recepción de datos IoT y alertas
│   │   ├── ai.js           # Recomendaciones con Google Gemini
│   │   ├── activities.js   # Actividades agrícolas y pagos
│   │   └── payment.js      # Integración de pagos (simulada)
│   ├── middleware/         # Autenticación, validación y manejo de errores
│   ├── utils/              # Utilidades (email)
│   ├── tests/              # Tests con Jest + Supertest
│   └── simulator.js        # Simulador IoT para desarrollo
│
└── frontend/               # SPA (React + Vite)
    └── src/
        ├── pages/          # Páginas por rol (owner/worker)
        └── components/     # Componentes reutilizables
```

**Stack tecnológico:**
- **Backend:** Node.js, Express 5, Prisma ORM, SQLite, JWT, bcrypt
- **Frontend:** React, Vite, Chart.js, Axios, Lucide Icons
- **IA:** Google Gemini 2.5 Flash API
- **Email:** Nodemailer (Gmail SMTP)
- **Pagos:** Stripe (modo simulado para demo académico)

---

## ⚙️ Requisitos del Sistema

- **Node.js** v18 o superior
- **npm** v8 o superior
- **Git**

---

## 🚀 Instalación y Configuración

### 1. Clonar el repositorio

```bash
git clone https://github.com/tu-usuario/brotify.git
cd brotify
```

### 2. Configurar el Backend

```bash
cd backend

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# ↑ Edita el archivo .env con tus valores reales
```

**Variables de entorno requeridas** (ver [.env.example](./backend/.env.example)):

| Variable | Descripción | Requerida |
|----------|-------------|-----------|
| `PORT` | Puerto del servidor (default: 3001) | No |
| `DATABASE_URL` | Ruta a la DB SQLite | **Sí** |
| `JWT_SECRET` | Clave secreta para tokens JWT | **Sí** |
| `GEMINI_API_KEY` | API Key de Google AI Studio | Para IA |
| `EMAIL_USER` | Correo Gmail para enviar códigos | Para email |
| `EMAIL_PASS` | Contraseña de aplicación Gmail | Para email |

> **💡 Obtener GEMINI_API_KEY gratis:** Ve a [aistudio.google.com](https://aistudio.google.com/app/apikey) → crear clave API

```bash
# Inicializar la base de datos
npx prisma db push

# Iniciar el servidor de desarrollo
node index.js
```

### 3. Configurar el Frontend

```bash
cd ../frontend

# Instalar dependencias
npm install

# Iniciar el servidor de desarrollo
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`

### 4. (Opcional) Iniciar el Simulador IoT

```bash
# En una terminal separada, desde el directorio backend/
node simulator.js
```

El simulador genera datos climáticos realistas para todas las fincas registradas.

---

## 🔐 Planes y Limitaciones

| Característica | Cultivo (Demo) | Cafetal | Productor |
|----------------|---------------|---------|-----------|
| Trabajadores | 2 | 15 | Ilimitado |
| Sensores IoT | 3 | 10 | Ilimitado |
| Recomendaciones IA/mes | 3 | Ilimitado | Ilimitado |
| Simulación IA | ❌ | ✅ | ✅ |
| Exportar CSV | ❌ | ✅ | ✅ |
| Múltiples fincas | ❌ | ❌ | ✅ |

---

## 🧪 Pruebas

```bash
cd backend

# Ejecutar todos los tests
npm test

# Modo verbose (más detalle)
npm run test:verbose
```

Los tests cubren:
- Cálculo de valores de actividades (`tests/calc.test.js`)
- Endpoints de autenticación (`tests/auth.test.js`)

---

## 📡 API Endpoints Principales

### Autenticación
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/register/owner` | Registrar dueño y finca |
| POST | `/api/auth/register/worker` | Registrar trabajador con código |
| POST | `/api/auth/login` | Iniciar sesión |
| POST | `/api/auth/forgot-password` | Solicitar código de recuperación |
| POST | `/api/auth/change-password` | Cambiar contraseña (autenticado) |

### IoT
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/iot/data` | Enviar datos del sensor (requiere deviceToken) |
| GET | `/api/iot/history/:farmId` | Historial de lecturas |
| GET | `/api/iot/alerts/:farmId` | Alertas de la finca |
| PUT | `/api/iot/alerts/:id/read` | Marcar alerta como leída |

### IA
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/ai/recommendation` | Generar recomendación (con caché 30min) |
| POST | `/api/ai/simulate` | Simular escenario climático |
| GET | `/api/ai/history/:farmId` | Historial de recomendaciones |

---

## 🔒 Seguridad

- Contraseñas hasheadas con **bcrypt** (salt rounds: 10)
- Autenticación por **JWT** (expira en 24h)
- Sensores IoT autenticados con **deviceToken** único por sensor
- Variables sensibles en `.env` (nunca en el repositorio)
- Validación de entradas con **express-validator**
- Middleware centralizado de manejo de errores

---

## 👥 Roles de Usuario

- **OWNER (Dueño):** Gestiona finca, trabajadores, sensores, actividades y pagos
- **WORKER (Trabajador):** Ve sus actividades asignadas, registra recolecciones y reporta problemas

---

## 📝 Notas para el Instructor

Este proyecto es académico. Algunas funcionalidades están en modo simulado:

- **Pagos (Stripe):** La integración es simulada con una página de checkout local. No se procesan pagos reales.
- **Email:** Si no hay credenciales configuradas, los códigos se guardan en `backend/mock-emails.log`
- **IoT:** El `simulator.js` reemplaza sensores físicos ESP32 para el entorno de desarrollo.

---

## 📄 Licencia

Proyecto académico — Universidad / Institución Educativa. 2026.
