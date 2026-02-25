<?php
require_once 'config.php';

// Prevent HTML error output from PHP
ini_set('display_errors', 0);
error_reporting(E_ALL);

// Return JSON for fatal errors
register_shutdown_function(function() {
    $error = error_get_last();
    if ($error !== null && in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR])) {
        while (ob_get_level()) { ob_end_clean(); }
        http_response_code(500);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Fatal Server Error: ' . $error['message']]);
        exit;
    }
});

header('Content-Type: application/json');

// Check if request is POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['error' => 'Method Not Allowed']);
    http_response_code(405);
    exit;
}

$action = $_POST['action'] ?? '';

// --- Helper for cURL to Supabase REST ---
function supabaseRequest($endpoint, $method = 'GET', $data = null, $headers = []) {
    $url = SUPABASE_URL . $endpoint;
    
    $defaultHeaders = [
        "apikey: " . SUPABASE_ANON_KEY,
        "Authorization: Bearer " . SUPABASE_ANON_KEY,
    ];
    $headers = array_merge($defaultHeaders, $headers);

    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    
    if ($method === 'POST') {
        curl_setopt($ch, CURLOPT_POST, true);
        if ($data) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $data);
        }
    }
    
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    
    return ['code' => $httpCode, 'data' => $response];
}


// --- ROUTE: create_share ---
if ($action === 'create_share') {
    $content = $_POST['content'] ?? '';
    $fileUrl = null;
    $type = 'text';

    // Handle File Upload to Supabase Storage if file exists
    if (isset($_FILES['file']) && $_FILES['file']['error'] === UPLOAD_ERR_OK) {
        $type = 'file';
        $fileTmpPath = $_FILES['file']['tmp_name'];
        $fileName = $_FILES['file']['name'];
        
        $fileExt = pathinfo($fileName, PATHINFO_EXTENSION);
        $randomFileName = uniqid() . '.' . $fileExt;
        
        $fileContent = file_get_contents($fileTmpPath);
        $mimeType = function_exists('mime_content_type') ? mime_content_type($fileTmpPath) : $_FILES['file']['type'];

        // Upload to storage bucket 'uploads'
        $endpoint = "/storage/v1/object/uploads/" . $randomFileName;
        $uploadHeaders = [
            "Content-Type: " . ($mimeType ? $mimeType : 'application/octet-stream')
        ];
        
        $res = supabaseRequest($endpoint, 'POST', $fileContent, $uploadHeaders);
        
        if ($res['code'] >= 200 && $res['code'] < 300) {
            // Get Public URL
            $fileUrl = SUPABASE_URL . "/storage/v1/object/public/uploads/" . $randomFileName;
        } else {
            echo json_encode(['error' => 'File upload to Supabase failed']);
            exit;
        }
    }

    // Call RPC to create share
    $rpcData = json_encode([
        'p_content' => $content ?: null,
        'p_file_url' => $fileUrl,
        'p_type' => $type
    ]);

    $rpcRes = supabaseRequest('/rest/v1/rpc/create_share', 'POST', $rpcData, ["Content-Type: application/json"]);

    if ($rpcRes['code'] >= 200 && $rpcRes['code'] < 300) {
        // RPC returns exactly the code as integer, e.g., "123"
        echo json_encode(['success' => true, 'code' => (int)$rpcRes['data']]);
    } else {
        echo json_encode(['error' => 'Error creating share in database.']);
    }
    exit;
}

// --- ROUTE: get_share ---
if ($action === 'get_share') {
    $code = isset($_POST['code']) ? (int)$_POST['code'] : 0;
    
    if ($code <= 0) {
        echo json_encode(['error' => 'Invalid code']);
        exit;
    }

    // Query 'shares' table
    $endpoint = "/rest/v1/shares?code=eq.{$code}&select=*";
    $res = supabaseRequest($endpoint, 'GET');
    
    if ($res['code'] >= 200 && $res['code'] < 300) {
        $dataArr = json_decode($res['data'], true);
        if (count($dataArr) > 0) {
            echo json_encode(['success' => true, 'data' => $dataArr[0]]);
        } else {
            echo json_encode(['error' => 'Code not found or expired']);
            http_response_code(404);
        }
    } else {
        echo json_encode(['error' => 'Error fetching from database']);
    }
    exit;
}

echo json_encode(['error' => 'Invalid action']);
http_response_code(400);

