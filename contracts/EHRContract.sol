// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title EHRContract
 * @dev 基于区块链的电子病历共享系统智能合约
 * 主要功能：
 * 1. 用户注册与身份管理
 * 2. 电子病历创建与哈希上链
 * 3. 访问授权与访问控制
 * 4. 审计日志记录
 */
contract EHRContract is Ownable {
    using Counters for Counters.Counter;
    
    // 计数器，用于生成唯一的病历 ID
    Counters.Counter private _recordIdCounter;
    
    // 枚举类型：用户角色
    enum UserRole {
        Patient,   // 患者
        Doctor,    // 医生
        Admin      // 管理员
    }
    
    // 枚举类型：访问申请状态
    enum AccessRequestStatus {
        Pending,   // 待审批
        Approved,  // 已批准
        Rejected   // 已拒绝
    }
    
    // 结构：用户信息
    struct User {
        string name;           // 用户名
        UserRole role;         // 角色
        bool isRegistered;     // 是否已注册
        uint256 registeredAt;  // 注册时间戳
        uint256[] ehrList;     // 病历 ID 列表
    }
    
    // 结构：电子病历基本信息
    struct EHR {
        address patient;       // 患者地址
        address doctor;        // 创建病历的医生地址
        string ipfsHash;       // IPFS 上加密病历数据的哈希
        string dataHash;       // 加密数据的 SHA-256 哈希（用于完整性验证）
        string encryptedAESKey; // 用患者公钥加密的 AES 密钥
        uint256 timestamp;     // 创建时间戳
        bool isActive;         // 是否有效
    }
    
    // 结构：访问申请
    struct AccessRequest {
        uint256 recordId;      // 病历 ID
        address doctor;        // 申请访问的医生地址
        address patient;       // 患者地址
        string reason;         // 申请理由
        AccessRequestStatus status; // 状态
        uint256 timestamp;     // 申请时间戳
        uint256 validUntil;    // 授权有效期（仅当 Approved 时有效）
        string rejectReason;   // 拒绝理由（仅当 Rejected 时有效）
    }
    
    // 结构：访问权限
    struct AccessPermission {
        uint256 recordId;      // 病历 ID
        address user;          // 被授权用户
        address granter;       // 授权者（患者）
        uint256 grantedAt;     // 授权时间
        uint256 validUntil;    // 有效期截止时间
        bool isActive;         // 是否有效
    }
    
    // 结构：审计日志
    struct AuditLog {
        uint256 recordId;      // 病历 ID（可选，0 表示不涉及特定病历）
        address user;          // 执行操作的用户
        string action;         // 操作类型
        address targetUser;    // 目标用户（可选）
        string reason;         // 原因/备注
        uint256 timestamp;     // 时间戳
    }
    
    // 映射：地址 -> 用户信息
    mapping(address => User) private _users;
    
    // 映射：病历 ID -> 病历信息
    mapping(uint256 => EHR) private _ehrs;
    
    // 映射：患者地址 -> 病历 ID 列表
    mapping(address => uint256[]) private _patientEHRs;
    
    // 映射：医生地址 -> 创建的病历 ID 列表
    mapping(address => uint256[]) private _doctorEHRs;
    
    // 映射：病历 ID -> 访问申请列表
    mapping(uint256 => AccessRequest[]) private _accessRequests;
    
    // 映射：(病历 ID, 用户地址) -> 访问权限
    mapping(bytes32 => AccessPermission) private _accessPermissions;
    
    // 数组：所有审计日志
    AuditLog[] private _auditLogs;
    
    // 映射：病历 ID -> 审计日志索引列表
    mapping(uint256 => uint256[]) private _recordAuditLogs;
    
    // 映射：用户地址 -> 审计日志索引列表
    mapping(address => uint256[]) private _userAuditLogs;
    
    // 事件
    event UserRegistered(address indexed user, string name, UserRole role);
    event EHRCreated(uint256 indexed recordId, address indexed patient, address indexed doctor, string ipfsHash);
    event AccessRequested(uint256 indexed recordId, address indexed doctor, address indexed patient, string reason);
    event AccessApproved(uint256 indexed recordId, address indexed doctor, address indexed patient, uint256 validUntil);
    event AccessRejected(uint256 indexed recordId, address indexed doctor, address indexed patient, string reason);
    event AccessRecorded(uint256 indexed recordId, address indexed user, string action);
    
    /**
     * @dev 修饰器：仅已注册用户可调用
     */
    modifier onlyRegistered() {
        require(_users[msg.sender].isRegistered, "EHRContract: 未注册用户");
        _;
    }
    
    /**
     * @dev 修饰器：仅医生可调用
     */
    modifier onlyDoctor() {
        require(_users[msg.sender].isRegistered, "EHRContract: 未注册用户");
        require(_users[msg.sender].role == UserRole.Doctor, "EHRContract: 仅医生可调用");
        _;
    }
    
    /**
     * @dev 修饰器：仅患者可调用
     */
    modifier onlyPatient() {
        require(_users[msg.sender].isRegistered, "EHRContract: 未注册用户");
        require(_users[msg.sender].role == UserRole.Patient, "EHRContract: 仅患者可调用");
        _;
    }
    
    /**
     * @dev 构造函数
     */
    constructor() {
        // 部署者默认为管理员
        _users[msg.sender] = User({
            name: "Admin",
            role: UserRole.Admin,
            isRegistered: true,
            registeredAt: block.timestamp,
            ehrList: new uint256[](0)
        });
    }
    
    /**
     * @dev 用户注册
     * @param name 用户名
     * @param role 角色 (0=Patient, 1=Doctor, 2=Admin)
     */
    function registerUser(string calldata name, uint8 role) external {
        require(!_users[msg.sender].isRegistered, "EHRContract: 用户已注册");
        require(role <= 2, "EHRContract: 无效角色");
        
        UserRole userRole = UserRole(role);
        
        _users[msg.sender] = User({
            name: name,
            role: userRole,
            isRegistered: true,
            registeredAt: block.timestamp,
            ehrList: new uint256[](0)
        });
        
        // 记录审计日志
        _addAuditLog(0, msg.sender, "register", address(0), "");
        
        emit UserRegistered(msg.sender, name, userRole);
    }
    
    /**
     * @dev 创建电子病历（仅医生可调用）
     * @param patient 患者地址
     * @param ipfsHash IPFS 上加密病历数据的哈希
     * @param dataHash 加密数据的 SHA-256 哈希
     * @param encryptedAESKey 用患者公钥加密的 AES 密钥
     * @return recordId 新创建的病历 ID
     */
    function createEHR(
        address patient,
        string calldata ipfsHash,
        string calldata dataHash,
        string calldata encryptedAESKey
    ) external onlyDoctor returns (uint256) {
        require(_users[patient].isRegistered, "EHRContract: 患者未注册");
        require(bytes(ipfsHash).length > 0, "EHRContract: IPFS 哈希不能为空");
        require(bytes(dataHash).length > 0, "EHRContract: 数据哈希不能为空");
        
        // 生成新的病历 ID
        _recordIdCounter.increment();
        uint256 recordId = _recordIdCounter.current();
        
        // 创建病历记录
        _ehrs[recordId] = EHR({
            patient: patient,
            doctor: msg.sender,
            ipfsHash: ipfsHash,
            dataHash: dataHash,
            encryptedAESKey: encryptedAESKey,
            timestamp: block.timestamp,
            isActive: true
        });
        
        // 更新患者的病历列表
        _patientEHRs[patient].push(recordId);
        _users[patient].ehrList.push(recordId);
        
        // 更新医生的病历列表
        _doctorEHRs[msg.sender].push(recordId);
        _users[msg.sender].ehrList.push(recordId);
        
        // 记录审计日志
        _addAuditLog(recordId, msg.sender, "create", patient, "");
        
        emit EHRCreated(recordId, patient, msg.sender, ipfsHash);
        
        return recordId;
    }
    
    /**
     * @dev 申请访问病历（医生申请）
     * @param recordId 病历 ID
     * @param reason 申请理由
     */
    function requestAccess(uint256 recordId, string calldata reason) external onlyDoctor {
        require(_ehrs[recordId].isActive, "EHRContract: 病历不存在或已失效");
        
        EHR storage ehr = _ehrs[recordId];
        
        // 创建访问申请
        AccessRequest memory request = AccessRequest({
            recordId: recordId,
            doctor: msg.sender,
            patient: ehr.patient,
            reason: reason,
            status: AccessRequestStatus.Pending,
            timestamp: block.timestamp,
            validUntil: 0,
            rejectReason: ""
        });
        
        _accessRequests[recordId].push(request);
        
        // 记录审计日志
        _addAuditLog(recordId, msg.sender, "request_access", ehr.patient, reason);
        
        emit AccessRequested(recordId, msg.sender, ehr.patient, reason);
    }
    
    /**
     * @dev 批准访问申请（患者批准）
     * @param recordId 病历 ID
     * @param doctor 医生地址
     * @param validUntil 有效期截止时间戳
     */
    function approveAccess(
        uint256 recordId,
        address doctor,
        uint256 validUntil
    ) external onlyPatient {
        require(_ehrs[recordId].isActive, "EHRContract: 病历不存在或已失效");
        require(_ehrs[recordId].patient == msg.sender, "EHRContract: 仅病历所有者可批准");
        require(validUntil > block.timestamp, "EHRContract: 有效期必须大于当前时间");
        
        // 查找并更新访问申请
        AccessRequest[] storage requests = _accessRequests[recordId];
        bool found = false;
        
        for (uint256 i = 0; i < requests.length; i++) {
            if (requests[i].doctor == doctor && requests[i].status == AccessRequestStatus.Pending) {
                requests[i].status = AccessRequestStatus.Approved;
                requests[i].validUntil = validUntil;
                found = true;
                break;
            }
        }
        
        require(found, "EHRContract: 未找到待处理的访问申请");
        
        // 创建访问权限
        bytes32 permissionKey = keccak256(abi.encodePacked(recordId, doctor));
        _accessPermissions[permissionKey] = AccessPermission({
            recordId: recordId,
            user: doctor,
            granter: msg.sender,
            grantedAt: block.timestamp,
            validUntil: validUntil,
            isActive: true
        });
        
        // 记录审计日志
        _addAuditLog(recordId, msg.sender, "approve_access", doctor, "");
        
        emit AccessApproved(recordId, doctor, msg.sender, validUntil);
    }
    
    /**
     * @dev 拒绝访问申请（患者拒绝）
     * @param recordId 病历 ID
     * @param doctor 医生地址
     * @param reason 拒绝理由
     */
    function rejectAccess(
        uint256 recordId,
        address doctor,
        string calldata reason
    ) external onlyPatient {
        require(_ehrs[recordId].isActive, "EHRContract: 病历不存在或已失效");
        require(_ehrs[recordId].patient == msg.sender, "EHRContract: 仅病历所有者可拒绝");
        
        // 查找并更新访问申请
        AccessRequest[] storage requests = _accessRequests[recordId];
        bool found = false;
        
        for (uint256 i = 0; i < requests.length; i++) {
            if (requests[i].doctor == doctor && requests[i].status == AccessRequestStatus.Pending) {
                requests[i].status = AccessRequestStatus.Rejected;
                requests[i].rejectReason = reason;
                found = true;
                break;
            }
        }
        
        require(found, "EHRContract: 未找到待处理的访问申请");
        
        // 记录审计日志
        _addAuditLog(recordId, msg.sender, "reject_access", doctor, reason);
        
        emit AccessRejected(recordId, doctor, msg.sender, reason);
    }
    
    /**
     * @dev 检查用户是否有权限访问病历
     * @param recordId 病历 ID
     * @param user 用户地址
     * @return 是否有权限
     */
    function checkAccess(uint256 recordId, address user) external view returns (bool) {
        require(_ehrs[recordId].isActive, "EHRContract: 病历不存在或已失效");
        
        EHR storage ehr = _ehrs[recordId];
        
        // 患者和创建病历的医生始终有权限
        if (user == ehr.patient || user == ehr.doctor) {
            return true;
        }
        
        // 检查是否有有效的授权
        bytes32 permissionKey = keccak256(abi.encodePacked(recordId, user));
        AccessPermission storage permission = _accessPermissions[permissionKey];
        
        return permission.isActive && permission.validUntil > block.timestamp;
    }
    
    /**
     * @dev 记录访问（每次查看病历时调用）
     * @param recordId 病历 ID
     * @param action 操作类型
     */
    function recordAccess(uint256 recordId, string calldata action) external {
        require(_ehrs[recordId].isActive, "EHRContract: 病历不存在或已失效");
        
        // 检查权限
        EHR storage ehr = _ehrs[recordId];
        bool hasAccess = false;
        
        if (msg.sender == ehr.patient || msg.sender == ehr.doctor) {
            hasAccess = true;
        } else {
            bytes32 permissionKey = keccak256(abi.encodePacked(recordId, msg.sender));
            AccessPermission storage permission = _accessPermissions[permissionKey];
            hasAccess = permission.isActive && permission.validUntil > block.timestamp;
        }
        
        require(hasAccess, "EHRContract: 无访问权限");
        
        // 记录审计日志
        _addAuditLog(recordId, msg.sender, action, address(0), "");
        
        emit AccessRecorded(recordId, msg.sender, action);
    }
    
    /**
     * @dev 获取用户信息
     * @param userAddress 用户地址
     * @return 用户信息
     */
    function getUserInfo(address userAddress) external view returns (
        string memory name,
        uint8 role,
        bool isRegistered,
        uint256 registeredAt
    ) {
        User storage user = _users[userAddress];
        return (
            user.name,
            uint8(user.role),
            user.isRegistered,
            user.registeredAt
        );
    }
    
    /**
     * @dev 获取病历信息
     * @param recordId 病历 ID
     * @return 病历信息
     */
    function getEHRInfo(uint256 recordId) external view returns (
        address patient,
        address doctor,
        string memory ipfsHash,
        string memory dataHash,
        string memory encryptedAESKey,
        uint256 timestamp,
        bool isActive
    ) {
        require(_ehrs[recordId].isActive, "EHRContract: 病历不存在或已失效");
        
        EHR storage ehr = _ehrs[recordId];
        return (
            ehr.patient,
            ehr.doctor,
            ehr.ipfsHash,
            ehr.dataHash,
            ehr.encryptedAESKey,
            ehr.timestamp,
            ehr.isActive
        );
    }
    
    /**
     * @dev 获取患者的病历列表
     * @param patient 患者地址
     * @return 病历 ID 列表
     */
    function getPatientEHRs(address patient) external view returns (uint256[] memory) {
        return _patientEHRs[patient];
    }
    
    /**
     * @dev 获取医生的病历列表
     * @param doctor 医生地址
     * @return 病历 ID 列表
     */
    function getDoctorEHRs(address doctor) external view returns (uint256[] memory) {
        return _doctorEHRs[doctor];
    }
    
    /**
     * @dev 获取病历的访问申请列表
     * @param recordId 病历 ID
     * @return 访问申请列表
     */
    function getAccessRequests(uint256 recordId) external view returns (AccessRequest[] memory) {
        return _accessRequests[recordId];
    }
    
    /**
     * @dev 添加审计日志（内部函数）
     */
    function _addAuditLog(
        uint256 recordId,
        address user,
        string memory action,
        address targetUser,
        string memory reason
    ) internal {
        AuditLog memory log = AuditLog({
            recordId: recordId,
            user: user,
            action: action,
            targetUser: targetUser,
            reason: reason,
            timestamp: block.timestamp
        });
        
        _auditLogs.push(log);
        uint256 logIndex = _auditLogs.length - 1;
        
        // 更新映射
        if (recordId > 0) {
            _recordAuditLogs[recordId].push(logIndex);
        }
        _userAuditLogs[user].push(logIndex);
    }
    
    /**
     * @dev 获取审计日志总数
     */
    function getAuditLogCount() external view returns (uint256) {
        return _auditLogs.length;
    }
    
    /**
     * @dev 获取审计日志（分页）
     * @param start 起始索引
     * @param limit 数量限制
     * @return 审计日志列表
     */
    function getAuditLogs(uint256 start, uint256 limit) external view returns (AuditLog[] memory) {
        require(start < _auditLogs.length, "EHRContract: 起始索引超出范围");
        
        uint256 end = start + limit;
        if (end > _auditLogs.length) {
            end = _auditLogs.length;
        }
        
        uint256 count = end - start;
        AuditLog[] memory logs = new AuditLog[](count);
        
        for (uint256 i = 0; i < count; i++) {
            logs[i] = _auditLogs[start + i];
        }
        
        return logs;
    }
    
    /**
     * @dev 获取病历的访问日志
     * @param recordId 病历 ID
     * @return 审计日志列表
     */
    function getRecordAccessLogs(uint256 recordId) external view returns (AuditLog[] memory) {
        uint256[] storage logIndices = _recordAuditLogs[recordId];
        AuditLog[] memory logs = new AuditLog[](logIndices.length);
        
        for (uint256 i = 0; i < logIndices.length; i++) {
            logs[i] = _auditLogs[logIndices[i]];
        }
        
        return logs;
    }
    
    /**
     * @dev 获取用户的审计日志
     * @param user 用户地址
     * @return 审计日志列表
     */
    function getUserAuditLogs(address user) external view returns (AuditLog[] memory) {
        uint256[] storage logIndices = _userAuditLogs[user];
        AuditLog[] memory logs = new AuditLog[](logIndices.length);
        
        for (uint256 i = 0; i < logIndices.length; i++) {
            logs[i] = _auditLogs[logIndices[i]];
        }
        
        return logs;
    }
}
