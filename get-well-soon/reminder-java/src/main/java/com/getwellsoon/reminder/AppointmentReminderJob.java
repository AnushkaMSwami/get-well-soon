package com.getwellsoon.reminder;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class AppointmentReminderJob {

    private static final Logger log = LoggerFactory.getLogger(AppointmentReminderJob.class);
    private final JdbcTemplate jdbc;

    public AppointmentReminderJob(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Scheduled(fixedRateString = "${reminder.cron.fixed-rate-ms:60000}")
    public void dispatchUpcomingReminders() {
        String querySql = """
            SELECT a.id AS appointment_id, a.appointment_date, a.slot_time,
                   pu.full_name AS patient_name, pu.mobile AS patient_mobile,
                   du.full_name AS doctor_name, h.name AS hospital_name
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            JOIN users pu ON pu.id = p.user_id
            JOIN doctors d ON d.id = a.doctor_id
            JOIN users du ON du.id = d.user_id
            JOIN hospitals h ON h.id = a.hospital_id
            LEFT JOIN reminder_logs rl ON rl.appointment_id = a.id
            WHERE a.status = 'Confirmed'
              AND a.appointment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 1 DAY)
              AND rl.id IS NULL
            """;

        List<Map<String, Object>> due = jdbc.queryForList(querySql);
        for (Map<String, Object> row : due) {
            long apptId = ((Number) row.get("appointment_id")).longValue();
            String msg = String.format(
                "Reminder for %s (%s): Confirmed checkup with %s at %s on %s %s.",
                row.get("patient_name"),
                row.get("patient_mobile"),
                row.get("doctor_name"),
                row.get("hospital_name"),
                row.get("appointment_date"),
                row.get("slot_time")
            );

            jdbc.update(
                "INSERT INTO reminder_logs (appointment_id, channel, message) VALUES (?, ?, ?)",
                apptId, "SMS/Email", msg
            );
            log.info("Dispatched appointment reminder: {}", msg);
        }
    }
}
