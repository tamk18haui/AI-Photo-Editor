package com.aiphotoeditor.admin;

import com.aiphotoeditor.common.ApiException;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdminReportControllerTest {
    private final LocalDate today=LocalDate.of(2026,12,7);
    @Test void acceptsSingleDayAnd366Days() {
        assertDoesNotThrow(()->AdminReportController.validateRange(today,today,today));
        assertDoesNotThrow(()->AdminReportController.validateRange(today.minusDays(365),today,today));
    }
    @Test void rejectsInvalidRanges() {
        assertThrows(ApiException.class,()->AdminReportController.validateRange(today.plusDays(1),today,today));
        assertThrows(ApiException.class,()->AdminReportController.validateRange(today,today.plusDays(1),today));
        assertThrows(ApiException.class,()->AdminReportController.validateRange(today.minusDays(366),today,today));
        assertThrows(ApiException.class,()->AdminReportController.validateRange(null,today,today));
        assertThrows(ApiException.class,()->AdminReportController.validateRange(LocalDate.of(1,1,1),LocalDate.of(1,1,2),today));
    }
    @Test void rejectsNonAdminBeforeReadingDatabase() {
        AdminService admin=mock(AdminService.class);JdbcTemplate jdbc=mock(JdbcTemplate.class);
        when(admin.requireAdmin()).thenThrow(new ApiException(HttpStatus.FORBIDDEN,"ADMIN_ONLY","Forbidden"));
        var controller=new AdminReportController(admin,jdbc);
        assertThrows(ApiException.class,()->controller.report(today,today));
        verify(admin).requireAdmin();verifyNoInteractions(jdbc);
    }
}
