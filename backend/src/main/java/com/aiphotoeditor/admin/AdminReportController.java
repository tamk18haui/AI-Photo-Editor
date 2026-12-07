package com.aiphotoeditor.admin;

import com.aiphotoeditor.common.ApiException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Read-only reporting of retained database records. Calendar days follow existing UTC traffic buckets. */
@RestController
@RequestMapping("/api/admin/reports")
public class AdminReportController {
    private final AdminService admin;
    private final JdbcTemplate jdbc;
    public AdminReportController(AdminService admin, JdbcTemplate jdbc) { this.admin=admin; this.jdbc=jdbc; }
    public record Daily(String day,long signups,long projects,long assets,long assetBytes,long jobs,long completed,long failed,long cancelled,long pending,long requests,long activeUsers,long saves,long audit) {}
    public record AiType(String provider,String type,long jobs,long completed,long failed,long cancelled,long pending,Double avgSeconds) {}
    public record AuditCount(String action,long count) {}
    public record Snapshot(long users,long active,long blocked,long admins,long free,long premiumActive,long premiumExpired,long projects,long assets,long assetBytes) {}
    public record Report(String from,String to,String zone,String generatedAt,Snapshot snapshot,Daily totals,List<Daily> daily,List<AiType> aiTypes,List<AuditCount> auditActions) {}
    static void validateRange(LocalDate from,LocalDate to,LocalDate today) {
        if(from==null||to==null||from.isBefore(LocalDate.of(1000,1,1))||from.isAfter(to)||to.isAfter(today)||ChronoUnit.DAYS.between(from,to)>365)
            throw new ApiException(HttpStatus.BAD_REQUEST,"INVALID_REPORT_RANGE","Select a valid date range of at most 366 days, ending no later than today (UTC)");
    }
    private long count(String sql,Object... args) { Long n=jdbc.queryForObject(sql,Long.class,args);return n==null?0:n; }
    private void daily(Map<LocalDate,long[]> rows,int offset,int width,String sql,Object... args) {
        jdbc.query(sql,(RowCallbackHandler) rs->{
            long[] values=rows.get(rs.getDate(1).toLocalDate());
            if(values!=null)for(int i=0;i<width;i++)values[offset+i]=rs.getLong(i+2);
        },args);
    }
    private static Daily row(String day,long[] n) { return new Daily(day,n[0],n[1],n[2],n[3],n[4],n[5],n[6],n[7],n[8],n[9],n[10],n[11],n[12]); }
    @GetMapping
    @Transactional(readOnly=true)
    public Report report(@RequestParam("from") @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,@RequestParam("to") @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        admin.requireAdmin();
        Instant now=Instant.now();validateRange(from,to,LocalDate.ofInstant(now,ZoneOffset.UTC));
        Object start=from.atStartOfDay(), end=to.plusDays(1).atStartOfDay();
        Object firstDay=java.sql.Date.valueOf(from),lastDay=java.sql.Date.valueOf(to);
        Map<LocalDate,long[]> rows=new LinkedHashMap<>();
        for(LocalDate d=from;!d.isAfter(to);d=d.plusDays(1))rows.put(d,new long[13]);
        daily(rows,0,1,"SELECT DATE(created_at),COUNT(*) FROM users WHERE created_at>=? AND created_at<? GROUP BY DATE(created_at)",start,end);
        daily(rows,1,1,"SELECT DATE(created_at),COUNT(*) FROM projects WHERE created_at>=? AND created_at<? GROUP BY DATE(created_at)",start,end);
        daily(rows,2,2,"SELECT DATE(created_at),COUNT(*),COALESCE(SUM(file_size),0) FROM assets WHERE created_at>=? AND created_at<? GROUP BY DATE(created_at)",start,end);
        String statuses="COUNT(*),SUM(CASE WHEN status='COMPLETED' THEN 1 ELSE 0 END),SUM(CASE WHEN status='FAILED' THEN 1 ELSE 0 END),SUM(CASE WHEN status='CANCELLED' THEN 1 ELSE 0 END),SUM(CASE WHEN status IN ('QUEUED','RUNNING') THEN 1 ELSE 0 END)";
        daily(rows,4,5,"SELECT DATE(created_at),"+statuses+" FROM ai_jobs WHERE created_at>=? AND created_at<? GROUP BY DATE(created_at)",start,end);
        daily(rows,9,2,"SELECT day,COALESCE(SUM(request_count),0),COUNT(DISTINCT user_id) FROM api_traffic_daily WHERE day>=? AND day<=? GROUP BY day",firstDay,lastDay);
        daily(rows,11,1,"SELECT DATE(created_at),COUNT(*) FROM edit_histories WHERE action_type='EDITOR_STATE_SAVE' AND created_at>=? AND created_at<? GROUP BY DATE(created_at)",start,end);
        daily(rows,12,1,"SELECT DATE(created_at),COUNT(*) FROM admin_audit_logs WHERE created_at>=? AND created_at<? GROUP BY DATE(created_at)",start,end);
        long[] sums=new long[13];List<Daily> trend=new ArrayList<>();
        rows.forEach((d,n)->{trend.add(row(d.toString(),n));for(int i=0;i<n.length;i++)sums[i]+=n[i];});
        // Distinct users over the whole period, not sum of distinct users per day.
        sums[10]=count("SELECT COUNT(DISTINCT user_id) FROM api_traffic_daily WHERE day>=? AND day<=?",firstDay,lastDay);
        List<AiType> types=jdbc.query("SELECT provider,type,"+statuses+",AVG(CASE WHEN status='COMPLETED' AND started_at IS NOT NULL AND finished_at>=started_at THEN TIMESTAMPDIFF(MICROSECOND,started_at,finished_at)/1000000.0 END) FROM ai_jobs WHERE created_at>=? AND created_at<? GROUP BY provider,type ORDER BY COUNT(*) DESC,provider,type",(rs,i)->new AiType(rs.getString(1),rs.getString(2),rs.getLong(3),rs.getLong(4),rs.getLong(5),rs.getLong(6),rs.getLong(7),rs.getObject(8)==null?null:rs.getDouble(8)),start,end);
        List<AuditCount> actions=jdbc.query("SELECT action,COUNT(*) FROM admin_audit_logs WHERE created_at>=? AND created_at<? GROUP BY action ORDER BY COUNT(*) DESC,action",(rs,i)->new AuditCount(rs.getString(1),rs.getLong(2)),start,end);
        Object cutoff=java.time.LocalDateTime.ofInstant(now,ZoneOffset.UTC);
        Snapshot snapshot=new Snapshot(count("SELECT COUNT(*) FROM users"),count("SELECT COUNT(*) FROM users WHERE account_status='ACTIVE'"),count("SELECT COUNT(*) FROM users WHERE account_status='BLOCKED'"),count("SELECT COUNT(*) FROM users WHERE account_role='ADMIN'"),count("SELECT COUNT(*) FROM users WHERE subscription_plan='FREE'"),count("SELECT COUNT(*) FROM users WHERE subscription_plan='PREMIUM' AND premium_until>?",cutoff),count("SELECT COUNT(*) FROM users WHERE subscription_plan='PREMIUM' AND (premium_until IS NULL OR premium_until<=?)",cutoff),count("SELECT COUNT(*) FROM projects"),count("SELECT COUNT(*) FROM assets"),count("SELECT COALESCE(SUM(file_size),0) FROM assets"));
        return new Report(from.toString(),to.toString(),"UTC",now.toString(),snapshot,row("TOTAL",sums),trend,types,actions);
    }
}
