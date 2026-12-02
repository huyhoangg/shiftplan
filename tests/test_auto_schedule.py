import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.cp_sat import CpSatOptimizer
from backend.scheduler import OptimizationResult, ProposedAssignment


def test_sample_proposal_is_valid_and_does_not_change_saved_roster(client):
    state = client.post('/api/schedules', json={'name': 'Auto week'}).json()
    base = f"/api/schedules/{state['id']}"
    for name in ['An', 'Binh', 'Chi', 'Dung', 'Em', 'Giang', 'Ha', 'Kim']:
        client.post(f'{base}/staff', json={'name': name, 'max_hours': 40})
    saved = client.post(f'{base}/demand/sample').json()
    response = client.post(f'{base}/auto-schedule')
    assert response.status_code == 200
    proposal = response.json()
    assert proposal['status'] == 'optimal'
    assert proposal['summary']['total_transactions'] == 3058
    assert len(proposal['schedule']['demand']) == 112
    assert proposal['summary']['shortage_hours'] == 0
    assert all(person['hours'] <= person['max_hours'] for person in proposal['summary']['per_staff'])
    assert client.get(base).json() == saved


def test_apply_saves_exact_reviewed_assignments_and_manual_edits_still_work(client):
    state = client.post('/api/schedules', json={'name': 'Apply week'}).json()
    base = f"/api/schedules/{state['id']}"
    client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 8})
    before = client.post(f'{base}/demand/sample').json()
    proposal = client.post(f'{base}/auto-schedule').json()
    result = client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']})
    assert result.status_code == 200
    applied = result.json()
    assert applied['assignments'] == proposal['schedule']['assignments']
    assert applied['summary'] == proposal['summary']
    assert client.get(base).json() == applied
    assert applied['summary']['shortage_hours'] > 0
    assert client.delete(f"{base}/assignments/{applied['assignments'][0]['id']}").status_code == 200
    after_edit = client.get(base).json()
    assert client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']}).status_code == 409
    assert client.get(base).json() == after_edit




@pytest.fixture
def small_week(client):
    state = client.post('/api/schedules', json={'name': 'Small week'}).json()
    base = f"/api/schedules/{state['id']}"
    for shift in state['shifts']:
        client.delete(f"{base}/shifts/{shift['id']}")
    client.post(f'{base}/shifts', json={'name': 'One hour', 'start_hour': 7, 'end_hour': 8})
    return base


def upload(client, base, rows):
    report = 'Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n' + '\n'.join(rows)
    result = client.post(f'{base}/demand', files={'file': ('demand.csv', report.encode(), 'text/csv')})
    assert result.status_code == 200
    return result.json()


def test_zero_staff_hours_precede_peak_shortage_and_fairness(small_week, client):
    base = small_week
    for name in ['An', 'Binh']:
        client.post(f'{base}/staff', json={'name': name, 'max_hours': 4})
    upload(client, base, ['7am,100,0,0,0,0,0,0'])
    proposal = client.post(f'{base}/auto-schedule').json()
    summary = proposal['summary']
    assert all(cell['assigned'] >= 1 for cell in summary['hourly'])
    assert summary['shortage_hours'] == 3
    assert [p['hours'] for p in summary['per_staff']] == [4, 4]


def test_peak_weight_selects_the_busiest_hours_when_capacity_is_scarce(small_week, client):
    base = small_week
    for name in ['An', 'Binh']:
        client.post(f'{base}/staff', json={'name': name, 'max_hours': 1})
    upload(client, base, ['7am,100,0,0,0,0,40,0'])
    proposal = client.post(f'{base}/auto-schedule').json()
    assert sorted(a['weekday'] for a in proposal['schedule']['assignments']) == [0, 5]


def test_normalized_fairness_handles_fractional_and_zero_limits(small_week, client):
    base = small_week
    for name, maximum in [('Part time', 3.5), ('Full time', 7), ('Inactive', 0)]:
        client.post(f'{base}/staff', json={'name': name, 'max_hours': maximum})
    upload(client, base, ['7am,0,0,0,0,0,0,0'])
    proposal = client.post(f'{base}/auto-schedule').json()
    assert proposal['summary']['shortage_hours'] == 0
    assert [p['hours'] for p in proposal['summary']['per_staff']] == [2, 5, 0]
    assert proposal['summary']['staff_hours'] == 7


@pytest.mark.parametrize('change', ['staff', 'limit', 'shift', 'demand', 'target', 'assignment'])
def test_stale_proposals_cannot_overwrite_newer_work(small_week, client, change):
    base = small_week
    state = client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 8}).json()
    state = upload(client, base, ['7am,20,20,20,20,20,20,20'])
    proposal = client.post(f'{base}/auto-schedule').json()
    if change in ('staff', 'limit'):
        client.put(f"{base}/staff/{state['staff'][0]['id']}", json={'name': 'An new' if change == 'staff' else 'An', 'max_hours': 7})
    elif change == 'shift':
        client.put(f"{base}/shifts/{state['shifts'][0]['id']}", json={'name': 'Revised', 'start_hour': 7, 'end_hour': 9})
    elif change == 'demand':
        upload(client, base, ['7am,40,20,20,20,20,20,20'])
    elif change == 'target':
        client.put(base, json={'name': state['name'], 'transactions_per_staff_hour': 30})
    else:
        client.post(f'{base}/assignments', json={'staff_id': state['staff'][0]['id'], 'shift_id': state['shifts'][0]['id'], 'weekday': 0})
    saved = client.get(base).json()
    response = client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']})
    assert response.status_code == 409
    assert 'changed' in response.json()['detail']
    assert client.get(base).json() == saved


def test_proposals_are_isolated_and_apply_rejects_tampering(small_week, client):
    base = small_week
    client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 8})
    upload(client, base, ['7am,0,0,0,0,0,0,0'])
    proposal = client.post(f'{base}/auto-schedule').json()
    other = client.post('/api/schedules', json={'name': 'Other'}).json()
    saved = client.get(base).json()
    assert client.post(f"/api/schedules/{other['id']}/auto-schedule/apply", json={'proposal_id': proposal['id']}).status_code == 409
    assert client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id'], 'assignments': []}).status_code == 422
    assert client.post(f'{base}/auto-schedule/apply', json={'proposal_id': '0' * 32}).status_code == 409
    assert client.get(base).json() == saved
    assert client.get(f"/api/schedules/{other['id']}").json() == other


@pytest.mark.parametrize('result_kind', ['timeout', 'no_solution', 'exception', 'invalid_overlap', 'invalid_cap', 'invalid_foreign', 'invalid_day'])
def test_solver_results_are_independently_checked(small_week, client, result_kind):
    base = small_week
    state = client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 1}).json()
    saved = upload(client, base, ['7am,0,0,0,0,0,0,0'])
    class FakeOptimizer:
        def optimize(self, problem):
            assignment = ProposedAssignment(problem.staff[0].id, problem.shifts[0].id, 0)
            if result_kind == 'exception':
                raise RuntimeError('Deliberate solver failure')
            if result_kind == 'no_solution':
                return OptimizationResult(None, 'unknown', 'search_stopped')
            assignments = (assignment,)
            if result_kind == 'invalid_overlap':
                assignments = (assignment, assignment)
            if result_kind == 'invalid_cap':
                assignments = (assignment, ProposedAssignment(assignment.staff_id, assignment.shift_id, 1))
            if result_kind == 'invalid_foreign':
                assignments = (ProposedAssignment('foreign', assignment.shift_id, 0),)
            if result_kind == 'invalid_day':
                assignments = (ProposedAssignment(assignment.staff_id, assignment.shift_id, 7),)
            return OptimizationResult(assignments, 'feasible', 'time_limit')
    client.app.state.optimizer = FakeOptimizer()
    response = client.post(f'{base}/auto-schedule')
    assert client.get(base).json() == saved
    if result_kind == 'timeout':
        assert response.status_code == 200
        assert response.json()['status'] == 'feasible'
        assert response.json()['termination'] == 'time_limit'
        assert client.post(f'{base}/auto-schedule/apply', json={'proposal_id': response.json()['id']}).status_code == 200
    else:
        assert response.status_code in (422, 503)


def test_missing_prerequisites_and_zero_capacity_are_distinct(client):
    state = client.post('/api/schedules', json={'name': 'Empty team'}).json()
    base = f"/api/schedules/{state['id']}"
    assert client.post(f'{base}/auto-schedule').status_code == 422
    client.post(f'{base}/staff', json={'name': 'Inactive', 'max_hours': 0})
    upload(client, base, ['7am,0,0,0,0,0,0,0'])
    proposal = client.post(f'{base}/auto-schedule').json()
    assert proposal['schedule']['assignments'] == []
    assert proposal['summary']['shortage_hours'] == 7
    assert client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']}).status_code == 200


def test_apply_is_durable_but_preview_expires_on_restart(tmp_path):
    path = str(tmp_path / 'restart.db')
    with TestClient(create_app(path, seed=False)) as first:
        state = first.post('/api/schedules', json={'name': 'Persistent'}).json()
        base = f"/api/schedules/{state['id']}"
        first.post(f'{base}/staff', json={'name': 'An', 'max_hours': 8})
        upload(first, base, ['7am,20,20,20,20,20,20,20'])
        proposal = first.post(f'{base}/auto-schedule').json()
        saved = first.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']}).json()
        pending = first.post(f'{base}/auto-schedule').json()
    with TestClient(create_app(path, seed=False)) as second:
        assert second.get(base).json() == saved
        assert second.post(f'{base}/auto-schedule/apply', json={'proposal_id': pending['id']}).status_code == 409
        assert second.get(base).json() == saved


def test_multiple_staff_apply_preserves_the_reviewed_assignment_identities(small_week, client):
    base = small_week
    for name in ['An', 'Binh']:
        client.post(f'{base}/staff', json={'name': name, 'max_hours': 4})
    upload(client, base, ['7am,20,20,20,20,20,20,20'])
    proposal = client.post(f'{base}/auto-schedule').json()
    applied = client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']}).json()
    assert applied['assignments'] == proposal['schedule']['assignments']


@pytest.mark.parametrize('windows', [
    [(7, 15), (15, 23)],
    [(7, 11), (11, 15), (15, 19), (19, 23)],
    [(7, 15), (11, 19), (15, 23)],
    [(7, 15), (15, 23), (9, 13), (12, 17)],
])
def test_configured_shift_shapes_respect_caps_and_actual_hour_overlap(client, windows):
    state = client.post('/api/schedules', json={'name': 'Shift shapes'}).json()
    base = f"/api/schedules/{state['id']}"
    for shift in state['shifts']:
        client.delete(f"{base}/shifts/{shift['id']}")
    for index, (start, end) in enumerate(windows):
        client.post(f'{base}/shifts', json={'name': f'Shift {index}', 'start_hour': start, 'end_hour': end})
    client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 16})
    client.post(f'{base}/demand/sample')
    proposal = client.post(f'{base}/auto-schedule').json()
    assert proposal['summary']['staff_hours'] <= 16
    assert proposal['summary']['staff_hours'] > 0
    for cell in proposal['summary']['hourly']:
        assert cell['assigned'] <= 1
    applied = client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']}).json()
    assert applied['summary'] == proposal['summary']


def test_adjacent_shifts_are_available_to_one_person_in_the_same_day(client):
    state = client.post('/api/schedules', json={'name': 'Adjacent'}).json()
    base = f"/api/schedules/{state['id']}"
    client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 112})
    client.post(f'{base}/demand/sample')
    proposal = client.post(f'{base}/auto-schedule').json()
    assignments = proposal['schedule']['assignments']
    assert len(assignments) == 14
    for weekday in range(7):
        assert sum(a['weekday'] == weekday for a in assignments) == 2
    assert proposal['summary']['staff_hours'] == 112



def test_changes_during_solving_do_not_hold_a_write_lock_or_get_overwritten(small_week, client):
    base = small_week
    client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 8})
    upload(client, base, ['7am,0,0,0,0,0,0,0'])
    class EditingOptimizer:
        def optimize(self, problem):
            changed = client.put(base, json={'name': 'Changed while solving', 'transactions_per_staff_hour': 30})
            assert changed.status_code == 200
            return OptimizationResult((), 'feasible', 'search_stopped')
    client.app.state.optimizer = EditingOptimizer()
    proposal = client.post(f'{base}/auto-schedule').json()
    changed = client.get(base).json()
    assert client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']}).status_code == 409
    assert client.get(base).json() == changed


def test_an_explicit_execution_limit_can_fail_without_replacing_the_roster(small_week, client):
    base = small_week
    client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 8})
    saved = upload(client, base, ['7am,20,20,20,20,20,20,20'])
    client.app.state.optimizer = CpSatOptimizer(time_limit=0)
    response = client.post(f'{base}/auto-schedule')
    assert response.status_code == 422
    assert 'time_limit' in response.json()['detail']
    assert client.get(base).json() == saved


@pytest.mark.parametrize('limits', [(2, 3, 5), (3, 3, 3)])
def test_fairness_matches_independent_enumeration_of_small_week(small_week, client, limits):
    from fractions import Fraction
    from itertools import product
    base = small_week
    for index, maximum in enumerate(limits):
        client.post(f'{base}/staff', json={'name': f'Person {index}', 'max_hours': maximum})
    upload(client, base, ['7am,0,0,0,0,0,0,0'])
    def fairness(hours):
        ratios = [Fraction(h) / maximum for h, maximum in zip(hours, limits)]
        average = sum(ratios) / len(ratios)
        return max(ratios) - min(ratios), sum(abs(r - average) for r in ratios)
    possible_hours = product(*(range(maximum + 1) for maximum in limits))
    optimum = min(fairness(hours) for hours in possible_hours if sum(hours) == 7)
    proposal = client.post(f'{base}/auto-schedule').json()
    actual = fairness([p['hours'] for p in proposal['summary']['per_staff']])
    assert actual == optimum


def test_older_generation_cannot_replace_a_newer_reviewed_preview(small_week, client):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Event, Lock
    base = small_week
    client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 8})
    upload(client, base, ['7am,0,0,0,0,0,0,0'])
    entered, release = Event(), Event()
    lock = Lock()
    class DelayedOptimizer:
        calls = 0
        def optimize(self, problem):
            with lock:
                self.calls += 1
                first = self.calls == 1
            if first:
                entered.set()
                assert release.wait(5)
            return OptimizationResult((), 'feasible', 'search_stopped')
    client.app.state.optimizer = DelayedOptimizer()
    with ThreadPoolExecutor(max_workers=1) as executor:
        older = executor.submit(client.post, f'{base}/auto-schedule')
        try:
            assert entered.wait(5)
            newer = client.post(f'{base}/auto-schedule').json()
        finally:
            release.set()
        older.result()
    assert client.post(f'{base}/auto-schedule/apply', json={'proposal_id': newer['id']}).status_code == 200


def test_generation_replaces_manual_choices_only_after_apply(small_week, client):
    base = small_week
    state = client.post(f'{base}/staff', json={'name': 'An', 'max_hours': 1}).json()
    upload(client, base, ['7am,0,0,0,0,100,0,0'])
    saved = client.post(f'{base}/assignments', json={
        'staff_id': state['staff'][0]['id'], 'shift_id': state['shifts'][0]['id'], 'weekday': 0,
    }).json()
    proposal = client.post(f'{base}/auto-schedule').json()
    assert proposal['schedule']['assignments'][0]['weekday'] == 4
    assert client.get(base).json() == saved
    applied = client.post(f'{base}/auto-schedule/apply', json={'proposal_id': proposal['id']}).json()
    assert applied['assignments'] == proposal['schedule']['assignments']
