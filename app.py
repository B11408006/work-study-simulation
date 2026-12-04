#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NTUST Cafeteria Pedestrian Flow Simulation - Flask Application
National Taiwan University of Science and Technology
Work Study (工作研究) 期末專題 - Phase 1

Usage:
    python app.py
Access:
    http://localhost:5000 or http://127.0.0.1:5000
"""

import os
import re
import io
import csv
import json
import uuid
import zipfile
import mimetypes
from datetime import datetime
from flask import Flask, send_from_directory, jsonify, request, send_file

# Ensure correct MIME types on all OS (especially Windows registry quirks)
mimetypes.init()
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('application/javascript', '.mjs')
mimetypes.add_type('text/css', '.css')
mimetypes.add_type('text/html', '.html')
mimetypes.add_type('model/gltf-binary', '.glb')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
PROJECTS_DIR = os.path.join(DATA_DIR, 'projects')
LABEL_SETTINGS_PATH = os.path.join(DATA_DIR, 'label_settings.json')
os.makedirs(PROJECTS_DIR, exist_ok=True)


def _safe_project_id(raw_id):
    cleaned = re.sub(r'[^a-zA-Z0-9_-]', '_', str(raw_id or '').strip())
    return cleaned[:64] if cleaned else f"proj_{uuid.uuid4().hex[:10]}"


def _project_path(project_id):
    safe_id = _safe_project_id(project_id)
    return os.path.join(PROJECTS_DIR, f"{safe_id}.json"), safe_id

app = Flask(
    __name__,
    static_folder=BASE_DIR,
    static_url_path=''
)

# Disable caching in development so edits to JS/CSS are reflected immediately
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0

@app.after_request
def add_header(response):
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '0'
    return response

@app.route('/')
def index():
    """Serve main simulation webpage"""
    return send_from_directory(BASE_DIR, 'index.html', mimetype='text/html')

@app.route('/js/<path:filename>')
def serve_js(filename):
    """Serve JavaScript modules with guaranteed application/javascript MIME type"""
    js_dir = os.path.join(BASE_DIR, 'js')
    response = send_from_directory(js_dir, filename)
    response.headers['Content-Type'] = 'application/javascript; charset=utf-8'
    return response

@app.route('/css/<path:filename>')
def serve_css(filename):
    """Serve CSS stylesheets with guaranteed text/css MIME type"""
    css_dir = os.path.join(BASE_DIR, 'css')
    response = send_from_directory(css_dir, filename)
    response.headers['Content-Type'] = 'text/css; charset=utf-8'
    return response

@app.route('/models/<path:filename>')
def serve_models(filename):
    """Serve GLB models with guaranteed model/gltf-binary MIME type"""
    models_dir = os.path.join(BASE_DIR, 'models')
    response = send_from_directory(models_dir, filename)
    response.headers['Content-Type'] = 'model/gltf-binary'
    return response

@app.route('/static/<path:filename>')
def serve_static(filename):
    """Compatibility route for static assets"""
    return send_from_directory(BASE_DIR, filename)

@app.route('/api/health')
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'ok',
        'project': 'NTUST Cafeteria Pedestrian Flow Simulation',
        'phase': 'Step 9.3 - Scene Editor Upgrade & Stair Navigation Fix',
        'port': int(os.environ.get('PORT', 5000))
    })


# =====================================================================
# Step 9.3: Permanent Scene Project Storage API (Independent JSON Files)
# =====================================================================

@app.route('/api/projects', methods=['GET'])
def list_projects():
    """List all permanently saved scene projects"""
    os.makedirs(PROJECTS_DIR, exist_ok=True)
    projects = []
    for fname in sorted(os.listdir(PROJECTS_DIR)):
        if not fname.endswith('.json'):
            continue
        fpath = os.path.join(PROJECTS_DIR, fname)
        try:
            with open(fpath, 'r', encoding='utf-8') as f:
                proj = json.load(f)
            projects.append({
                'id': proj.get('id', fname[:-5]),
                'name': proj.get('name', fname[:-5]),
                'description': proj.get('description', ''),
                'baseLayout': proj.get('baseLayout', 'before'),
                'createdAt': proj.get('createdAt', ''),
                'updatedAt': proj.get('updatedAt', ''),
                'wallCount': len((proj.get('data') or {}).get('walls', [])),
                'source': proj.get('source', 'User Custom')
            })
        except Exception as e:
            print(f"[Projects API] Skipping invalid project file {fname}: {e}")
    projects.sort(key=lambda p: p.get('updatedAt', ''), reverse=True)
    return jsonify({'status': 'ok', 'projects': projects})


@app.route('/api/projects', methods=['POST'])
def create_project():
    """Create a new independent scene project JSON file (never overwrites existing)"""
    payload = request.get_json(silent=True) or {}
    name = str(payload.get('name') or '').strip()
    if not name:
        return jsonify({'status': 'error', 'message': 'Project name is required'}), 400

    now_iso = datetime.now().isoformat(timespec='seconds')
    raw_id = payload.get('id') or f"proj_{uuid.uuid4().hex[:10]}"
    fpath, safe_id = _project_path(raw_id)

    # Guarantee unique ID so we never accidentally overwrite another project
    while os.path.exists(fpath):
        safe_id = f"{safe_id[:48]}_{uuid.uuid4().hex[:6]}"
        fpath = os.path.join(PROJECTS_DIR, f"{safe_id}.json")

    project_doc = {
        'id': safe_id,
        'name': name,
        'description': str(payload.get('description') or ''),
        'baseLayout': str(payload.get('baseLayout') or 'before'),
        'source': str(payload.get('source') or 'User Custom'),
        'createdAt': payload.get('createdAt') or now_iso,
        'updatedAt': now_iso,
        'data': payload.get('data') or {}
    }

    with open(fpath, 'w', encoding='utf-8') as f:
        json.dump(project_doc, f, ensure_ascii=False, indent=2)

    return jsonify({'status': 'ok', 'project': project_doc}), 201


@app.route('/api/projects/<project_id>', methods=['GET'])
def get_project(project_id):
    """Load full JSON content of a specific saved project"""
    fpath, safe_id = _project_path(project_id)
    if not os.path.exists(fpath):
        return jsonify({'status': 'error', 'message': f'Project {safe_id} not found'}), 404
    try:
        with open(fpath, 'r', encoding='utf-8') as f:
            proj = json.load(f)
        return jsonify({'status': 'ok', 'project': proj})
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/projects/<project_id>', methods=['PUT'])
def update_project(project_id):
    """Update an existing project JSON file in place"""
    fpath, safe_id = _project_path(project_id)
    payload = request.get_json(silent=True) or {}
    now_iso = datetime.now().isoformat(timespec='seconds')

    existing = {}
    if os.path.exists(fpath):
        try:
            with open(fpath, 'r', encoding='utf-8') as f:
                existing = json.load(f)
        except Exception:
            existing = {}

    project_doc = {
        'id': safe_id,
        'name': str(payload.get('name') or existing.get('name') or safe_id).strip(),
        'description': str(payload.get('description') if 'description' in payload else existing.get('description', '')),
        'baseLayout': str(payload.get('baseLayout') or existing.get('baseLayout') or 'before'),
        'source': str(payload.get('source') or existing.get('source') or 'User Custom'),
        'createdAt': existing.get('createdAt') or payload.get('createdAt') or now_iso,
        'updatedAt': now_iso,
        'data': payload.get('data') if 'data' in payload else existing.get('data', {})
    }

    with open(fpath, 'w', encoding='utf-8') as f:
        json.dump(project_doc, f, ensure_ascii=False, indent=2)

    return jsonify({'status': 'ok', 'project': project_doc})


@app.route('/api/projects/<project_id>/rename', methods=['POST'])
def rename_project(project_id):
    """Rename a saved project"""
    fpath, safe_id = _project_path(project_id)
    if not os.path.exists(fpath):
        return jsonify({'status': 'error', 'message': 'Project not found'}), 404
    payload = request.get_json(silent=True) or {}
    new_name = str(payload.get('name') or '').strip()
    if not new_name:
        return jsonify({'status': 'error', 'message': 'New name is required'}), 400

    with open(fpath, 'r', encoding='utf-8') as f:
        proj = json.load(f)
    proj['name'] = new_name
    proj['updatedAt'] = datetime.now().isoformat(timespec='seconds')
    with open(fpath, 'w', encoding='utf-8') as f:
        json.dump(proj, f, ensure_ascii=False, indent=2)
    return jsonify({'status': 'ok', 'project': proj})


@app.route('/api/projects/<project_id>/duplicate', methods=['POST'])
def duplicate_project(project_id):
    """Duplicate an existing project into a new independent JSON file"""
    fpath, safe_id = _project_path(project_id)
    if not os.path.exists(fpath):
        return jsonify({'status': 'error', 'message': 'Source project not found'}), 404
    payload = request.get_json(silent=True) or {}
    with open(fpath, 'r', encoding='utf-8') as f:
        src = json.load(f)

    now_iso = datetime.now().isoformat(timespec='seconds')
    new_id = f"proj_{uuid.uuid4().hex[:10]}"
    new_path = os.path.join(PROJECTS_DIR, f"{new_id}.json")
    new_name = str(payload.get('name') or f"{src.get('name', safe_id)} (Copy)").strip()

    dup_doc = {
        'id': new_id,
        'name': new_name,
        'description': src.get('description', ''),
        'baseLayout': src.get('baseLayout', 'before'),
        'source': src.get('source', 'User Custom'),
        'createdAt': now_iso,
        'updatedAt': now_iso,
        'data': src.get('data', {})
    }
    with open(new_path, 'w', encoding='utf-8') as f:
        json.dump(dup_doc, f, ensure_ascii=False, indent=2)
    return jsonify({'status': 'ok', 'project': dup_doc}), 201


@app.route('/api/projects/<project_id>', methods=['DELETE'])
def delete_project(project_id):
    """Delete a saved user project JSON file"""
    fpath, safe_id = _project_path(project_id)
    if not os.path.exists(fpath):
        return jsonify({'status': 'error', 'message': 'Project not found'}), 404
    os.remove(fpath)
    return jsonify({'status': 'ok', 'deletedId': safe_id})


@app.route('/api/settings/labels', methods=['GET', 'PUT'])
def label_settings_api():
    """Persist global per-object facility label settings permanently"""
    os.makedirs(DATA_DIR, exist_ok=True)
    if request.method == 'GET':
        if not os.path.exists(LABEL_SETTINGS_PATH):
            return jsonify({'status': 'ok', 'settings': None})
        try:
            with open(LABEL_SETTINGS_PATH, 'r', encoding='utf-8') as f:
                return jsonify({'status': 'ok', 'settings': json.load(f)})
        except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500
    else:
        payload = request.get_json(silent=True) or {}
        with open(LABEL_SETTINGS_PATH, 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        return jsonify({'status': 'ok', 'settings': payload})


# =====================================================================
# Step 9.7 Item 6.5: Export All Data (8-Sheet Excel .xlsx & CSV .zip)
# =====================================================================

EXPORT_SHEET_ORDER = [
    'Parameters',
    'Field Observations',
    'Time Study',
    'Flow Process Chart',
    'Flow Diagram',
    'Before Results',
    'After B Results',
    'Comparison'
]


@app.route('/api/export/all-xlsx', methods=['POST'])
def export_all_xlsx():
    """Export all 8 Group 6 Research Data tables as a formatted multi-sheet .xlsx workbook"""
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment

    payload = request.get_json(silent=True) or {}
    sheets = payload.get('sheets') or {}

    wb = openpyxl.Workbook()
    # Remove default blank sheet
    wb.remove(wb.active)

    header_fill = PatternFill(start_color='1E3A8A', end_color='1E3A8A', fill_type='solid')
    header_font = Font(bold=True, color='FFFFFF', size=10)

    for sheet_name in EXPORT_SHEET_ORDER:
        rows = sheets.get(sheet_name) or []
        ws = wb.create_sheet(title=sheet_name[:31])

        if not rows:
            ws.append(['Notice'])
            ws.append(['No data recorded yet (N/A)'])
            continue

        headers = list(rows[0].keys())
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal='center', vertical='center')

        for r in rows:
            ws.append([r.get(h, '') if r.get(h, '') is not None else '' for h in headers])

        # Auto-fit column widths reasonably
        for col_idx, h in enumerate(headers, start=1):
            max_len = max([len(str(h))] + [len(str(r.get(h, ''))) for r in rows])
            col_letter = openpyxl.utils.get_column_letter(col_idx)
            ws.column_dimensions[col_letter].width = min(48, max(12, max_len + 4))

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    fname = f"NTUST_Cafeteria_Group6_AllData_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return send_file(
        buf,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        as_attachment=True,
        download_name=fname
    )


@app.route('/api/export/all-csv-zip', methods=['POST'])
def export_all_csv_zip():
    """Export all 8 Group 6 Research Data tables as UTF-8 BOM CSV files packaged in a single ZIP"""
    payload = request.get_json(silent=True) or {}
    sheets = payload.get('sheets') or {}

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:
        for idx, sheet_name in enumerate(EXPORT_SHEET_ORDER, start=1):
            rows = sheets.get(sheet_name) or []
            csv_io = io.StringIO()
            writer = csv.writer(csv_io)
            if rows:
                headers = list(rows[0].keys())
                writer.writerow(headers)
                for r in rows:
                    writer.writerow([r.get(h, '') if r.get(h, '') is not None else '' for h in headers])
            else:
                writer.writerow(['Notice'])
                writer.writerow(['No data recorded yet (N/A)'])

            safe_name = sheet_name.replace(' ', '_')
            zf.writestr(f"{idx:02d}_{safe_name}.csv", ('\ufeff' + csv_io.getvalue()).encode('utf-8'))

    buf.seek(0)
    fname = f"NTUST_Cafeteria_Group6_AllData_CSV_{datetime.now().strftime('%Y%m%d_%H%M%S')}.zip"
    return send_file(
        buf,
        mimetype='application/zip',
        as_attachment=True,
        download_name=fname
    )


def _build_formatted_xlsx(sheets_dict, sheet_order):
    """Shared openpyxl workbook builder with crisp headers, auto-fit columns, and freeze panes"""
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment

    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    header_fill = PatternFill(start_color='1E3A8A', end_color='1E3A8A', fill_type='solid')
    header_font = Font(bold=True, color='FFFFFF', size=10)

    for sheet_name in sheet_order:
        rows = sheets_dict.get(sheet_name) or []
        ws = wb.create_sheet(title=sheet_name[:31])
        ws.freeze_panes = 'A2'

        if not rows:
            ws.append(['Notice'])
            ws.append(['No data recorded yet (N/A)'])
            continue

        headers = list(rows[0].keys())
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal='center', vertical='center')

        for r in rows:
            ws.append([r.get(h, '') if r.get(h, '') is not None else '' for h in headers])

        for col_idx, h in enumerate(headers, start=1):
            max_len = max([len(str(h))] + [len(str(r.get(h, ''))) for r in rows])
            col_letter = openpyxl.utils.get_column_letter(col_idx)
            ws.column_dimensions[col_letter].width = min(52, max(13, max_len + 4))

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf


# =====================================================================
# Step 9.10 Item 2: Group 6 Field Observations Export (.xlsx)
# =====================================================================
FIELD_OBS_SHEET_ORDER = [
    'Field Observations',
    'Time Study Data',
    'Pedestrian Flow Data',
    'Facility Dimensions'
]


@app.route('/api/export/field-observations-xlsx', methods=['POST'])
def export_field_observations_xlsx():
    """Export strictly Group 6 field-observed data into Group6_Field_Observations.xlsx (4 sheets)"""
    payload = request.get_json(silent=True) or {}
    sheets = payload.get('sheets') or {}
    buf = _build_formatted_xlsx(sheets, FIELD_OBS_SHEET_ORDER)
    return send_file(
        buf,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        as_attachment=True,
        download_name='Group6_Field_Observations.xlsx'
    )


# =====================================================================
# Step 9.10 Item 3.5: Before & After Comparison Export (.xlsx)
# =====================================================================
BEFORE_AFTER_SHEET_ORDER = [
    'Comparison Summary',
    'Before Results',
    'After B Results',
    'Time Series',
    'Simulation Parameters'
]


@app.route('/api/export/before-after-xlsx', methods=['POST'])
def export_before_after_xlsx():
    """Export paired Before vs. After B simulation comparison into Group6_Before_After_Comparison.xlsx (5 sheets)"""
    payload = request.get_json(silent=True) or {}
    sheets = payload.get('sheets') or {}
    buf = _build_formatted_xlsx(sheets, BEFORE_AFTER_SHEET_ORDER)
    return send_file(
        buf,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        as_attachment=True,
        download_name='Group6_Before_After_Comparison.xlsx'
    )


if __name__ == '__main__':
    host = os.environ.get('HOST', '0.0.0.0')
    port = int(os.environ.get('PORT', 5000))
    print("=" * 68)
    print("  NTUST 第一學生餐廳人流動線模擬系統 (Flask Server)")
    print("  Work Study 期末專題 - Phase 1")
    print("=" * 68)
    print(f"  * 本機網址: http://localhost:{port}")
    print(f"  * 監聽位址: http://{host}:{port}")
    print("  * 按下 Ctrl+C 可停止伺服器")
    print("=" * 68)
    
    app.run(host=host, port=port, debug=False, threaded=True, use_reloader=False)
