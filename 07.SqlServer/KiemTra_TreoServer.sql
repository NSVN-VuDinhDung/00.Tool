/* =====================================================================
   KIỂM TRA SQL SERVER BỊ TREO / LOG TEMPDB ĐẦY
   ---------------------------------------------------------------------
   Cách dùng trong SSMS:
     - Bôi đen từng BƯỚC rồi bấm F5 (hoặc chạy cả file cũng an toàn:
       các lệnh KILL / SHRINK đều đang để trong comment).
     - Cần quyền VIEW SERVER STATE (tài khoản DBA / sysadmin).
     - Các lệnh DBCC in kết quả sang tab "Messages", không phải "Results".

   Thứ tự xử lý:
     BƯỚC 1-2  : Ai đang chạy, ai đang chặn ai
     BƯỚC 3-4  : Log tempdb có bị giữ không, phiên nào giữ   <-- quan trọng nhất
     BƯỚC 5-6  : Ai chiếm tempdb, các bảng tạm ## to cỡ nào
     BƯỚC 7    : Câu đang treo kẹt ở bước nào trong kế hoạch thực thi
     BƯỚC 8    : Câu tốn tài nguyên nhất (lịch sử)
     BƯỚC 9    : KILL phiên gây treo
     BƯỚC 10   : Giải phóng log tempdb và kiểm tra lại
   ===================================================================== */


/* =====================================================================
   BƯỚC 1. NHỮNG CÂU ĐANG CHẠY, XẾP THEO THỜI GIAN CHẠY GIẢM DẦN
   ---------------------------------------------------------------------
   Cách đọc:
     chay_sec lớn + cpu_sec lớn, wait_type NULL / SOS_SCHEDULER_YIELD
         -> câu tự tính rất nặng (truy vấn con lặp, JOIN làm số dòng tăng vọt)
     wait_type = LCK_M_*      -> đang bị phiên khác chặn (xem cột bi_chan_boi, BƯỚC 2)
     wait_type = PAGEIOLATCH_* -> đang đọc ổ đĩa nhiều
     wait_type = CXPACKET / CXCONSUMER -> chạy song song, chờ luồng của chính nó
     Cột ke_hoach: bấm vào để mở sơ đồ thực thi.
   ===================================================================== */
SELECT r.session_id, s.login_name, s.host_name, s.program_name,
       r.status, r.command,
       r.blocking_session_id      AS bi_chan_boi,
       r.wait_type, r.wait_time/1000 AS wait_sec,
       r.cpu_time/1000            AS cpu_sec,
       r.total_elapsed_time/1000  AS chay_sec,
       r.logical_reads, r.writes, r.open_transaction_count,
       DB_NAME(r.database_id)     AS db,
       SUBSTRING(t.text, r.statement_start_offset/2 + 1,
         (CASE r.statement_end_offset WHEN -1 THEN DATALENGTH(t.text)
          ELSE r.statement_end_offset END - r.statement_start_offset)/2 + 1) AS cau_dang_chay,
       t.text       AS ca_batch,
       p.query_plan AS ke_hoach
FROM sys.dm_exec_requests r
JOIN sys.dm_exec_sessions s ON s.session_id = r.session_id
CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
OUTER APPLY sys.dm_exec_query_plan(r.plan_handle) p
WHERE s.is_user_process = 1 AND r.session_id <> @@SPID
ORDER BY r.total_elapsed_time DESC;
GO


/* =====================================================================
   BƯỚC 2. PHIÊN ĐẦU CHUỖI ĐANG CHẶN CÁC PHIÊN KHÁC
   ---------------------------------------------------------------------
   Không ra dòng nào = không có chặn nhau.
   status = sleeping -> phiên đã chạy xong nhưng QUÊN COMMIT/ROLLBACK,
                        giao dịch vẫn mở nên vẫn giữ khoá.
   ===================================================================== */
SELECT s.session_id, s.login_name, s.host_name, s.program_name, s.status,
       (SELECT COUNT(*) FROM sys.dm_exec_requests x
        WHERE x.blocking_session_id = s.session_id) AS so_phien_bi_chan,
       t.text AS cau_gan_nhat
FROM sys.dm_exec_sessions s
LEFT JOIN sys.dm_exec_connections c ON c.session_id = s.session_id
OUTER APPLY sys.dm_exec_sql_text(c.most_recent_sql_handle) t
WHERE s.session_id IN     (SELECT blocking_session_id FROM sys.dm_exec_requests WHERE blocking_session_id > 0)
  AND s.session_id NOT IN (SELECT session_id FROM sys.dm_exec_requests WHERE blocking_session_id > 0);
GO


/* =====================================================================
   BƯỚC 3. LOG CÓ BỊ GIỮ KHÔNG
   ---------------------------------------------------------------------
   DBCC SQLPERF(LOGSPACE): cột "Log Space Used (%)" của tempdb gần 100%
       là nguy hiểm (chạm 100% -> lỗi 9002, cả server như bị treo).
   log_reuse_wait_desc:
       NOTHING            -> bình thường
       ACTIVE_TRANSACTION -> có giao dịch mở lâu đang giữ log -> xem BƯỚC 4
   DBCC OPENTRAN: dòng OLDACT_SPID = phiên giữ log, OLDACT_STARTTIME = bắt đầu lúc nào.
   ===================================================================== */
DBCC SQLPERF(LOGSPACE);

SELECT name, recovery_model_desc, log_reuse_wait_desc
FROM sys.databases
ORDER BY CASE WHEN log_reuse_wait_desc = 'NOTHING' THEN 1 ELSE 0 END, name;

DBCC OPENTRAN('tempdb') WITH TABLERESULTS;
GO


/* =====================================================================
   BƯỚC 4. CHI TIẾT CÁC GIAO DỊCH ĐANG MỞ TRONG TEMPDB  (quan trọng nhất)
   ---------------------------------------------------------------------
   Xếp theo thời điểm bắt đầu, CŨ NHẤT Ở TRÊN.
   -> DÒNG ĐẦU TIÊN là phiên đang giữ log tempdb (cần KILL ở BƯỚC 9).
      Đừng nhìn log_mb: phiên chỉ ghi 100 MB vẫn có thể giữ lại hàng chục GB
      log của người khác, vì nó mở giao dịch sớm nhất.
   Giao dịch bình thường chỉ kéo dài mili giây - vài giây; so_gio hàng giờ là bất thường.

   ten_bang_tam: tên bảng ## do GetTempTable đặt theo dạng
       ##<NEWID><tên hàm><email bỏ @pvi.com.vn và dấu chấm>
       vd ##3F2A9C1B...BCBT_GARASR_KENHquyenvm -> báo cáo BCBT_GARASR_KENH, user quyenvm
   status: running  -> cau_lenh là câu ĐANG chạy
           sleeping -> đã chạy xong nhưng chưa commit, cau_lenh là câu chạy gần nhất
   ===================================================================== */
SELECT
    st.session_id                                           AS spid,
    at.transaction_begin_time                               AS bat_dau,
    DATEDIFF(SECOND, at.transaction_begin_time, GETDATE())  AS so_giay,
    CAST(DATEDIFF(SECOND, at.transaction_begin_time, GETDATE()) / 3600.0 AS decimal(10,1)) AS so_gio,
    CAST(dt.database_transaction_log_bytes_used / 1048576.0 AS decimal(18,2)) AS log_mb,
    s.status, s.login_name, s.host_name, s.program_name,
    r.command, r.wait_type, r.blocking_session_id           AS bi_chan_boi,
    bang.ten_bang_tam,
    CASE WHEN r.session_id IS NOT NULL THEN
         SUBSTRING(t.text, r.statement_start_offset/2 + 1,
           (CASE r.statement_end_offset WHEN -1 THEN DATALENGTH(t.text)
            ELSE r.statement_end_offset END - r.statement_start_offset)/2 + 1)
         ELSE t.text END                                    AS cau_lenh
FROM sys.dm_tran_database_transactions dt
JOIN sys.dm_tran_session_transactions st ON st.transaction_id = dt.transaction_id
JOIN sys.dm_tran_active_transactions  at ON at.transaction_id = dt.transaction_id
JOIN sys.dm_exec_sessions s              ON s.session_id      = st.session_id
LEFT JOIN sys.dm_exec_requests r         ON r.session_id      = st.session_id
LEFT JOIN sys.dm_exec_connections c      ON c.session_id      = st.session_id
OUTER APPLY sys.dm_exec_sql_text(COALESCE(r.sql_handle, c.most_recent_sql_handle)) t
OUTER APPLY (
    SELECT STUFF((
        SELECT DISTINCT ', ' + o.name
        FROM sys.dm_tran_locks l
        JOIN tempdb.sys.objects o ON o.object_id = l.resource_associated_entity_id
        WHERE l.request_session_id   = st.session_id
          AND l.resource_database_id = 2          -- tempdb
          AND l.resource_type        = 'OBJECT'
          AND o.name LIKE '##%'
        FOR XML PATH('')), 1, 2, '') AS ten_bang_tam
) bang
WHERE dt.database_id = 2                          -- chỉ giao dịch trong tempdb
ORDER BY at.transaction_begin_time;
GO


/* =====================================================================
   BƯỚC 5. PHIÊN NÀO ĐANG CHIẾM TEMPDB (dung lượng dữ liệu, không phải log)
   ---------------------------------------------------------------------
   bang_tam_mb  : bảng tạm #, ## của phiên
   sort_hash_mb : vùng làm việc nội bộ (sort, hash join, spool)
   ===================================================================== */
SELECT * FROM (
  SELECT u.session_id, s.login_name, s.host_name,
         SUM(u.user_objects_alloc_page_count     - u.user_objects_dealloc_page_count)     * 8 / 1024 AS bang_tam_mb,
         SUM(u.internal_objects_alloc_page_count - u.internal_objects_dealloc_page_count) * 8 / 1024 AS sort_hash_mb
  FROM (SELECT session_id, user_objects_alloc_page_count, user_objects_dealloc_page_count,
               internal_objects_alloc_page_count, internal_objects_dealloc_page_count
        FROM sys.dm_db_session_space_usage
        UNION ALL
        SELECT session_id, user_objects_alloc_page_count, user_objects_dealloc_page_count,
               internal_objects_alloc_page_count, internal_objects_dealloc_page_count
        FROM sys.dm_db_task_space_usage) u
  JOIN sys.dm_exec_sessions s ON s.session_id = u.session_id
  GROUP BY u.session_id, s.login_name, s.host_name
) x
WHERE bang_tam_mb + sort_hash_mb > 0
ORDER BY bang_tam_mb + sort_hash_mb DESC;
GO


/* =====================================================================
   BƯỚC 6. CÁC BẢNG TẠM ## HIỆN CÓ, SỐ DÒNG, TẠO LÚC NÀO
   ---------------------------------------------------------------------
   Xếp theo thời điểm tạo: bảng tạo cuối cùng cho biết báo cáo đã chạy tới bước nào.
   Muốn lọc theo user / báo cáo thì đổi điều kiện LIKE, vd '##%quyenvm%'
   hoặc '##%BCBT_GARASR_KENH%'.
   ===================================================================== */
SELECT t.name, t.create_date, SUM(p.rows) AS so_dong
FROM tempdb.sys.tables t
JOIN tempdb.sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
WHERE t.name LIKE '##%'
GROUP BY t.name, t.create_date
ORDER BY t.create_date;
GO


/* =====================================================================
   BƯỚC 7. CÂU ĐANG TREO KẸT Ở BƯỚC NÀO   >>> SỬA SỐ @spid TRƯỚC KHI CHẠY <<<
   ---------------------------------------------------------------------
   7a. Kế hoạch thực thi đang chạy, kèm số dòng THỰC TẾ (SQL Server 2016 SP1 trở lên).
       Bấm vào cột query_plan để mở.
   7b. Tiến độ từng bước (có dữ liệu khi lightweight profiling bật, mặc định từ 2019).
       Bước nào row_count lớn gấp nhiều lần estimate_row_count, hoặc
       logical_read_count khổng lồ -> đó là chỗ làm câu lệnh chạy lâu.
   ===================================================================== */
DECLARE @spid INT = 93;      -- <<< thay bằng spid tìm được ở BƯỚC 1 / BƯỚC 4

SELECT query_plan FROM sys.dm_exec_query_statistics_xml(@spid);

SELECT node_id, physical_operator_name,
       OBJECT_NAME(object_id, database_id) AS bang,
       row_count, estimate_row_count, elapsed_time_ms, cpu_time_ms, logical_read_count
FROM sys.dm_exec_query_profiles
WHERE session_id = @spid
ORDER BY row_count DESC;
GO


/* =====================================================================
   BƯỚC 8. CÂU TỐN TÀI NGUYÊN NHẤT TỪ TRƯỚC TỚI GIỜ (lịch sử trong cache)
   ---------------------------------------------------------------------
   Đổi ORDER BY thành total_logical_reads để xếp theo lượng đọc.
   ===================================================================== */
SELECT TOP 20
       qs.total_worker_time  / 1000000 AS tong_cpu_sec,
       qs.total_elapsed_time / 1000000 AS tong_tg_sec,
       qs.execution_count, qs.total_logical_reads, qs.last_execution_time,
       SUBSTRING(t.text, qs.statement_start_offset/2 + 1,
         (CASE qs.statement_end_offset WHEN -1 THEN DATALENGTH(t.text)
          ELSE qs.statement_end_offset END - qs.statement_start_offset)/2 + 1) AS cau_lenh
FROM sys.dm_exec_query_stats qs
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) t
ORDER BY qs.total_worker_time DESC;
GO


/* =====================================================================
   BƯỚC 9. KILL PHIÊN GÂY TREO   >>> BỎ COMMENT VÀ SỬA SỐ TRƯỚC KHI CHẠY <<<
   ---------------------------------------------------------------------
   - Kill phiên ở DÒNG ĐẦU của BƯỚC 4 (phiên giữ log tempdb).
   - Kill cả các phiên chạy lại cùng báo cáo (cùng tên bảng ## / cùng câu lệnh).
   - Rollback mất thời gian tương ứng lượng log phiên đó đã ghi (log_mb ở BƯỚC 4),
     thường nhanh hơn nhiều so với thời gian đã chạy.
   - Đừng restart SQL Server nếu chưa cần: kill đúng phiên là đủ.
   - Báo người dùng tạm dừng, không bấm chạy lại báo cáo.
   ===================================================================== */
-- KILL 93;
-- KILL 93 WITH STATUSONLY;   -- xem rollback đã chạy được bao nhiêu %, chạy lại nhiều lần để theo dõi
GO


/* =====================================================================
   BƯỚC 10. GIẢI PHÓNG LOG TEMPDB VÀ KIỂM TRA LẠI (sau khi KILL xong)
   ---------------------------------------------------------------------
   Mong đợi: log_reuse_wait_desc = NOTHING và % log tempdb giảm mạnh.
   Nếu vẫn ACTIVE_TRANSACTION -> chạy lại BƯỚC 4, phiên cũ nhất tiếp theo
   đang giữ log, xử lý tương tự.
   ===================================================================== */
USE tempdb;
CHECKPOINT;

SELECT name, log_reuse_wait_desc FROM sys.databases WHERE name = 'tempdb';
DBCC SQLPERF(LOGSPACE);

/* 10b. (Không bắt buộc) Thu nhỏ file log tempdb, chỉ khi ổ đĩa đang thiếu chỗ.
        Phải làm SAU khi log_reuse_wait_desc = NOTHING.
        Lấy tên logical của file log rồi thay vào 'templog' bên dưới;
        4096 = kích thước đích (MB). */
SELECT name AS ten_logical, physical_name, size * 8 / 1024 AS size_mb
FROM tempdb.sys.database_files
WHERE type_desc = 'LOG';

-- DBCC SHRINKFILE (templog, 4096);
GO
