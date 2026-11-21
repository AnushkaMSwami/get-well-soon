import { verifyJwt } from './middleware/auth.js';
import { pool } from './db.js';

export function attachSocketHandlers(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const decoded = token ? verifyJwt(token) : null;
    if (!decoded) return next(new Error('Unauthorized'));
    socket.data.user = decoded;
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;

    socket.on('appointment:join', async ({ appointmentId }) => {
      const [rows] = await pool.query(
        'SELECT id, patient_id, doctor_id FROM appointments WHERE id = ?',
        [Number(appointmentId)]
      );
      const appt = rows[0];
      if (!appt) return;
      const ok =
        (user.role === 'patient' && user.profileId === appt.patient_id) ||
        (user.role === 'doctor' && user.profileId === appt.doctor_id);
      if (ok) socket.join(`appointment:${appt.id}`);
    });

    socket.on('chat:send', async ({ appointmentId, text }) => {
      const clean = String(text || '').trim();
      if (!clean) return;
      await pool.query(
        'INSERT INTO chat_messages (appointment_id, sender_user_id, sender_role, message_text) VALUES (?, ?, ?, ?)',
        [Number(appointmentId), user.userId, user.role, clean]
      );
      io.to(`appointment:${Number(appointmentId)}`).emit('chat:message', {
        appointment_id: Number(appointmentId),
        sender_user_id: user.userId,
        sender_role: user.role,
        sender_name: user.name,
        message_text: clean,
        sent_at: new Date().toISOString(),
      });
    });

    socket.on('call:offer', ({ appointmentId, sdp, callType }) => {
      socket.to(`appointment:${Number(appointmentId)}`).emit('call:offer', {
        appointmentId, sdp, callType, fromName: user.name,
      });
    });

    socket.on('call:answer', ({ appointmentId, sdp }) => {
      socket.to(`appointment:${Number(appointmentId)}`).emit('call:answer', { appointmentId, sdp });
    });

    socket.on('call:ice-candidate', ({ appointmentId, candidate }) => {
      socket.to(`appointment:${Number(appointmentId)}`).emit('call:ice-candidate', { appointmentId, candidate });
    });

    socket.on('call:end', ({ appointmentId }) => {
      socket.to(`appointment:${Number(appointmentId)}`).emit('call:end', { appointmentId });
    });
  });
}
