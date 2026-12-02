"""OR-Tools adapter for whole-week shift selection with lexicographic objectives."""
from collections import defaultdict
from math import floor
from time import monotonic

from ortools.sat.python import cp_model

from .scheduler import OptimizationResult, ProposedAssignment, SchedulingProblem


class CpSatOptimizer:
    def __init__(self, time_limit: float | None = None):
        self.time_limit = time_limit

    def optimize(self, problem: SchedulingProblem) -> OptimizationResult:
        started = monotonic()
        model = cp_model.CpModel()
        choices = {}
        at_hour = defaultdict(list)
        hours = []
        for person_index, person in enumerate(problem.staff):
            person_choices = []
            for day in range(7):
                for shift in problem.shifts:
                    choice = model.new_bool_var(f'assignment_{person_index}_{day}_{shift.id}')
                    choices[(person.id, day, shift.id)] = choice
                    person_choices.append((shift.end_hour - shift.start_hour) * choice)
                    for hour in range(shift.start_hour, shift.end_hour):
                        at_hour[(day, hour)].append(choice)
                for hour in range(24):
                    model.add(sum(choices[(person.id, day, s.id)] for s in problem.shifts
                                  if s.start_hour <= hour < s.end_hour) <= 1)
            assigned = model.new_int_var(0, floor(person.max_hours), f'hours_{person_index}')
            model.add(assigned == sum(person_choices))
            hours.append(assigned)

        required = {(c.weekday, c.hour): c for c in problem.demand}
        zero_hours, weighted_shortages, excess_hours = [], [], []
        peak = max((c.transactions for c in problem.demand), default=0)
        for day in range(7):
            for hour in range(24):
                cell = required.get((day, hour))
                target = cell.required if cell else 0
                assigned = sum(at_hour[(day, hour)])
                excess = model.new_int_var(0, len(problem.staff), f'excess_{day}_{hour}')
                model.add_max_equality(excess, [assigned - target, 0])
                excess_hours.append(excess)
                if cell:
                    zero = model.new_bool_var(f'empty_{day}_{hour}')
                    model.add(assigned == 0).only_enforce_if(zero)
                    model.add(assigned >= 1).only_enforce_if(zero.Not())
                    zero_hours.append(zero)
                    shortage = model.new_int_var(0, target, f'shortage_{day}_{hour}')
                    model.add_max_equality(shortage, [target - assigned, 0])
                    # Exact common scaling of 1 + 2 * transactions / peak, with no rounding.
                    weight = peak + 2 * cell.transactions if peak else 1
                    weighted_shortages.append(weight * shortage)

        # Quantize utilization to 0.0001 (one hundredth of a percentage point).
        # An allowed-assignment table supports arbitrary finite fractional weekly maxima
        # without large common denominators or unsafe integer coefficients.
        scale = 10_000
        utilization = []
        for index, person in enumerate(problem.staff):
            if person.max_hours > 0:
                value = model.new_int_var(0, scale, f'utilization_{index}')
                model.add_allowed_assignments([hours[index], value],
                    [(h, round(scale * h / person.max_hours)) for h in range(floor(person.max_hours) + 1)])
                utilization.append(value)
        spread = model.new_int_var(0, scale, 'utilization_spread')
        deviation = []
        if utilization:
            highest = model.new_int_var(0, scale, 'highest_utilization')
            lowest = model.new_int_var(0, scale, 'lowest_utilization')
            model.add_max_equality(highest, utilization)
            model.add_min_equality(lowest, utilization)
            model.add(spread == highest - lowest)
            total_utilization = sum(utilization)
            for index, value in enumerate(utilization):
                difference = model.new_int_var(0, len(utilization) * scale, f'deviation_{index}')
                model.add_abs_equality(difference, len(utilization) * value - total_utilization)
                deviation.append(difference)
        else:
            model.add(spread == 0)

        objectives = [('unstaffed_hours', sum(zero_hours)),
                      ('weighted_shortage', sum(weighted_shortages)),
                      ('excess_hours', sum(excess_hours)),
                      ('utilization_range', spread), ('utilization_l1', sum(deviation))]
        incumbent = None
        incumbent_values = None
        completed = []
        for objective_index, (name, objective) in enumerate(objectives):
            if incumbent_values is not None:
                model.add(objective <= incumbent_values[objective_index])
            model.minimize(objective)
            solver = cp_model.CpSolver()
            solver.parameters.num_search_workers = 8
            if self.time_limit is not None:
                remaining = self.time_limit - (monotonic() - started)
                if remaining <= 0:
                    return OptimizationResult(incumbent, 'feasible' if incumbent is not None else 'unknown',
                                              'time_limit', monotonic() - started, tuple(completed))
                solver.parameters.max_time_in_seconds = remaining
            status = solver.solve(model)
            if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
                candidate_values = tuple(solver.value(expression) for _, expression in objectives)
                if incumbent_values is None or candidate_values <= incumbent_values:
                    incumbent_values = candidate_values
                    incumbent = tuple(ProposedAssignment(person, shift, day)
                                      for (person, day, shift), choice in choices.items()
                                      if solver.value(choice))
            if status != cp_model.OPTIMAL:
                termination = {cp_model.MODEL_INVALID: 'model_invalid', cp_model.INFEASIBLE: 'infeasible',
                               cp_model.FEASIBLE: 'time_limit', cp_model.UNKNOWN: 'search_stopped'}[status]
                return OptimizationResult(incumbent, 'feasible' if incumbent is not None else 'unknown',
                                          termination, monotonic() - started, tuple(completed))
            completed.append(name)
            model.add(objective == solver.value(objective))
            model.clear_hints()
            for choice in choices.values():
                model.add_hint(choice, solver.value(choice))
        return OptimizationResult(incumbent, 'optimal', 'completed', monotonic() - started, tuple(completed))
