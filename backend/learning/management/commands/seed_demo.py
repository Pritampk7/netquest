from django.core.management.base import BaseCommand
from learning.models import Mission, Track


def python_evaluator(function_name, test_cases, skill_slug="python-fundamentals", skill_title="Python fundamentals", skill_gain=10):
    return {
        "engine": "python_function",
        "function_name": function_name,
        "test_cases": test_cases,
        "criteria": [
            {"id": f"test-{index}", "label": case["name"], "points": case["points"]}
            for index, case in enumerate(test_cases, start=1)
        ],
        "skill_slug": skill_slug,
        "skill_title": skill_title,
        "skill_gain": skill_gain,
    }


def ansible_evaluator(profile, criteria, **rules):
    return {
        "engine": "ansible_playbook",
        "profile": profile,
        "criteria": criteria,
        "rules": rules,
        "skill_slug": "ansible",
        "skill_title": "Ansible",
        "skill_gain": 15,
    }


class Command(BaseCommand):
    help = "Create or update the NetQuest curriculum and Phase 2 evaluators."

    def handle(self, *args, **options):
        track_specs = [
            {
                "slug": "beginner", "title": "Beginner", "subtitle": "Build your foundations", "level": "beginner",
                "description": "Build confidence with Python, Linux and networking fundamentals.", "order": 1,
                "estimated_days": 7, "icon": "sprout",
                "missions": [
                    {
                        "slug": "python-up-interfaces", "day_number": 1, "title": "Find the interfaces that are up",
                        "summary": "Use a Python loop to turn interface data into a clean inventory.",
                        "lesson": "Network automation often starts with structured data. A device might return a list of interfaces, each represented by a dictionary. A for loop lets you inspect each record, and an if statement lets you select only the interfaces you need.\n\nIn this mission, write a reusable function that returns the names of interfaces whose status is exactly 'up'.",
                        "challenge": "Complete get_up_interfaces(interfaces). Loop through the list, select entries whose status is 'up', append each matching interface name to a result list, and return that list.",
                        "hint": "Start with an empty list. Loop through each interface dictionary, check its status, and append its name only when the status is 'up'.",
                        "sample_input": '[{"name": "GigabitEthernet0/0", "status": "up"}, {"name": "GigabitEthernet0/1", "status": "down"}]',
                        "starter_code": "def get_up_interfaces(interfaces):\n    up_interfaces = []\n\n    # TODO: loop through interfaces\n    # TODO: keep only interfaces with status == 'up'\n    # TODO: append the interface name\n\n    return up_interfaces\n",
                        "task_type": "python_function", "xp_reward": 100, "duration_minutes": 15,
                        "evaluation_config": python_evaluator("get_up_interfaces", [
                            {"name": "Filters mixed interface states", "points": 40, "args": [[{"name": "Gi0/0", "status": "up"}, {"name": "Gi0/1", "status": "down"}, {"name": "Lo0", "status": "up"}]], "expected": ["Gi0/0", "Lo0"]},
                            {"name": "Handles an empty interface list", "points": 20, "args": [[]], "expected": []},
                            {"name": "Treats status matching as exact", "points": 20, "args": [[{"name": "Eth1", "status": "UP"}, {"name": "Eth2", "status": "down"}]], "expected": []},
                            {"name": "Returns the single active interface", "points": 20, "args": [[{"name": "Eth3", "status": "up"}]], "expected": ["Eth3"]},
                        ]),
                    },
                    {
                        "slug": "python-device-dictionaries", "day_number": 2, "title": "Build a device inventory",
                        "summary": "Represent routers and their management addresses with dictionaries.",
                        "lesson": "Dictionaries map keys to values. In network automation, a hostname is often a useful key and its management IP is the value. A loop can transform a list of device records into an inventory dictionary.",
                        "challenge": "Complete build_device_inventory(devices). Return a dictionary where each hostname maps to its management_ip.",
                        "hint": "Create an empty dictionary and populate it using the hostname and management_ip from each device.",
                        "sample_input": '[{"hostname": "R1", "management_ip": "10.0.0.1"}, {"hostname": "R2", "management_ip": "10.0.0.2"}]',
                        "starter_code": "def build_device_inventory(devices):\n    inventory = {}\n\n    # TODO: add hostname -> management_ip entries\n\n    return inventory\n",
                        "task_type": "python_function", "xp_reward": 100, "duration_minutes": 15,
                        "evaluation_config": python_evaluator("build_device_inventory", [
                            {"name": "Maps multiple hostnames to management IPs", "points": 50, "args": [[{"hostname": "R1", "management_ip": "10.0.0.1"}, {"hostname": "R2", "management_ip": "10.0.0.2"}]], "expected": {"R1": "10.0.0.1", "R2": "10.0.0.2"}},
                            {"name": "Returns an empty inventory for no devices", "points": 25, "args": [[]], "expected": {}},
                            {"name": "Handles a single device", "points": 25, "args": [[{"hostname": "EDGE-1", "management_ip": "192.0.2.1"}]], "expected": {"EDGE-1": "192.0.2.1"}},
                        ]),
                    },
                    {
                        "slug": "python-functions", "day_number": 3, "title": "Create reusable helpers",
                        "summary": "Normalize common interface abbreviations with a reusable function.",
                        "lesson": "Small functions make automation easier to read, reuse and test. Device CLIs often abbreviate interface types. A normalization helper can convert common short forms into consistent names before reporting or comparing data.",
                        "challenge": "Complete normalize_interface_name(name). Expand Gi and G to GigabitEthernet, and Te to TenGigabitEthernet. Leave other names unchanged.",
                        "hint": "Check the beginning of the name with startswith(), then keep the suffix after the matched abbreviation.",
                        "sample_input": '"Gi0/0" -> "GigabitEthernet0/0"',
                        "starter_code": "def normalize_interface_name(name):\n    # TODO: expand Gi, G and Te prefixes\n    return name\n",
                        "task_type": "python_function", "xp_reward": 100, "duration_minutes": 15,
                        "evaluation_config": python_evaluator("normalize_interface_name", [
                            {"name": "Expands Gi abbreviation", "points": 30, "args": ["Gi0/0"], "expected": "GigabitEthernet0/0"},
                            {"name": "Expands G abbreviation", "points": 25, "args": ["G0/1"], "expected": "GigabitEthernet0/1"},
                            {"name": "Expands TenGigabitEthernet abbreviation", "points": 25, "args": ["Te1/0/1"], "expected": "TenGigabitEthernet1/0/1"},
                            {"name": "Leaves an unknown interface name unchanged", "points": 20, "args": ["Loopback0"], "expected": "Loopback0"},
                        ]),
                    },
                    {
                        "slug": "python-json-reports", "day_number": 4, "title": "Generate an inventory report",
                        "summary": "Transform device records into a predictable report structure.",
                        "lesson": "APIs and automation tools exchange structured data. A Python dictionary containing lists and primitive values can be serialized as JSON. Consistent output keys make downstream systems easier to integrate.",
                        "challenge": "Complete build_inventory_report(devices). Return total_devices and a devices list containing each device's hostname and management_ip.",
                        "hint": "Build a new list of dictionaries, then return it alongside the number of input devices.",
                        "sample_input": '[{"hostname": "R1", "management_ip": "10.0.0.1"}]',
                        "starter_code": "def build_inventory_report(devices):\n    # TODO: build a normalized devices list\n    return {\"total_devices\": 0, \"devices\": []}\n",
                        "task_type": "python_function", "xp_reward": 100, "duration_minutes": 15,
                        "evaluation_config": python_evaluator("build_inventory_report", [
                            {"name": "Creates a complete report for multiple devices", "points": 50, "args": [[{"hostname": "R1", "management_ip": "10.0.0.1", "site": "Pune"}, {"hostname": "R2", "management_ip": "10.0.0.2"}]], "expected": {"total_devices": 2, "devices": [{"hostname": "R1", "management_ip": "10.0.0.1"}, {"hostname": "R2", "management_ip": "10.0.0.2"}]}},
                            {"name": "Creates a valid empty report", "points": 25, "args": [[]], "expected": {"total_devices": 0, "devices": []}},
                            {"name": "Keeps only the documented report fields", "points": 25, "args": [[{"hostname": "SW1", "management_ip": "192.0.2.10", "vendor": "Cisco"}]], "expected": {"total_devices": 1, "devices": [{"hostname": "SW1", "management_ip": "192.0.2.10"}]}},
                        ]),
                    },
                    {
                        "slug": "python-exceptions", "day_number": 5, "title": "Handle unreachable devices",
                        "summary": "Convert successful and failed connection results into clear status records.",
                        "lesson": "Network devices can be unreachable, reject credentials or return unexpected output. Reliable automation handles failures explicitly instead of stopping an entire workflow. This exercise models the result of a connection attempt without opening a real network connection.",
                        "challenge": "Complete handle_device_result(result). If ok is true, return status=success and the output. Otherwise return status=error and the supplied error message, defaulting to 'Unknown error'.",
                        "hint": "Use an if/else branch. The dictionary get() method can provide a safe default when a key is absent.",
                        "sample_input": '{"ok": false, "error": "Connection timed out"}',
                        "starter_code": "def handle_device_result(result):\n    # TODO: handle success and failure separately\n    return {\"status\": \"unknown\"}\n",
                        "task_type": "python_function", "xp_reward": 100, "duration_minutes": 15,
                        "evaluation_config": python_evaluator("handle_device_result", [
                            {"name": "Preserves successful command output", "points": 40, "args": [{"ok": True, "output": "GigabitEthernet0/0 up"}], "expected": {"status": "success", "output": "GigabitEthernet0/0 up"}},
                            {"name": "Reports a connection failure", "points": 35, "args": [{"ok": False, "error": "Connection timed out"}], "expected": {"status": "error", "error": "Connection timed out"}},
                            {"name": "Uses a safe default error message", "points": 25, "args": [{"ok": False}], "expected": {"status": "error", "error": "Unknown error"}},
                        ]),
                    },
                    {
                        "slug": "netmiko-first-connection", "day_number": 6, "title": "Prepare your first Netmiko connection",
                        "summary": "Build a connection parameter dictionary for a network device.",
                        "lesson": "Netmiko uses a connection dictionary to describe a device platform, host, username, password and port. This mission focuses on preparing and validating those parameters. Actual SSH connections to lab routers arrive in the lab phase; credentials in this exercise are sample values only.",
                        "challenge": "Complete build_netmiko_params(device). Return device_type, host, username, password and port. Default port to 22 when it is not supplied.",
                        "hint": "Copy the required fields from the input dictionary and use get('port', 22) for the optional port.",
                        "sample_input": '{"device_type": "cisco_ios", "host": "192.0.2.10", "username": "lab", "password": "example"}',
                        "starter_code": "def build_netmiko_params(device):\n    # TODO: return the connection parameters\n    return {}\n",
                        "task_type": "python_function", "xp_reward": 150, "duration_minutes": 20,
                        "evaluation_config": python_evaluator("build_netmiko_params", [
                            {"name": "Builds connection parameters with the default SSH port", "points": 50, "args": [{"device_type": "cisco_ios", "host": "192.0.2.10", "username": "lab", "password": "example"}], "expected": {"device_type": "cisco_ios", "host": "192.0.2.10", "username": "lab", "password": "example", "port": 22}},
                            {"name": "Preserves a custom SSH port", "points": 30, "args": [{"device_type": "juniper_junos", "host": "192.0.2.20", "username": "student", "password": "secret", "port": 2222}], "expected": {"device_type": "juniper_junos", "host": "192.0.2.20", "username": "student", "password": "secret", "port": 2222}},
                            {"name": "Returns only the connection fields", "points": 20, "args": [{"device_type": "cisco_xe", "host": "198.51.100.1", "username": "admin", "password": "pw", "site": "branch"}], "expected": {"device_type": "cisco_xe", "host": "198.51.100.1", "username": "admin", "password": "pw", "port": 22}},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=12),
                    },
                    {
                        "slug": "mini-project-inventory", "day_number": 7, "title": "Mini project: network health summary",
                        "summary": "Combine device results into a compact operations summary.",
                        "lesson": "A useful automation script should summarize outcomes, not just print raw device output. A health summary can show the size of the fleet and how many devices responded successfully.",
                        "challenge": "Complete build_network_summary(results). Return total, reachable and unreachable counts based on each record's reachable boolean.",
                        "hint": "Loop over the results and increment one of the two counters based on reachable.",
                        "sample_input": '[{"hostname": "R1", "reachable": true}, {"hostname": "R2", "reachable": false}]',
                        "starter_code": "def build_network_summary(results):\n    # TODO: count reachable and unreachable devices\n    return {\"total\": 0, \"reachable\": 0, \"unreachable\": 0}\n",
                        "task_type": "python_function", "xp_reward": 200, "duration_minutes": 25,
                        "evaluation_config": python_evaluator("build_network_summary", [
                            {"name": "Counts a mixed fleet correctly", "points": 50, "args": [[{"hostname": "R1", "reachable": True}, {"hostname": "R2", "reachable": False}, {"hostname": "R3", "reachable": True}]], "expected": {"total": 3, "reachable": 2, "unreachable": 1}},
                            {"name": "Handles an empty fleet", "points": 25, "args": [[]], "expected": {"total": 0, "reachable": 0, "unreachable": 0}},
                            {"name": "Counts an all-unreachable fleet", "points": 25, "args": [[{"hostname": "R1", "reachable": False}, {"hostname": "R2", "reachable": False}]], "expected": {"total": 2, "reachable": 0, "unreachable": 2}},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=15),
                    },
                ],
            },
            {
                "slug": "intermediate", "title": "Intermediate", "subtitle": "Automate real devices", "level": "intermediate",
                "description": "Move from scripting basics into APIs, Netmiko, templates and Ansible.", "order": 2,
                "estimated_days": 10, "icon": "workflow",
                "missions": [
                    {
                        "slug": "api-first-request", "day_number": 1, "title": "Normalize a network API response",
                        "summary": "Handle successful and failed REST API responses consistently.",
                        "lesson": "REST APIs commonly return an HTTP status code and a JSON response body. Normalize that response before the rest of an automation workflow consumes it.",
                        "challenge": "Complete normalize_api_devices(response). Return response['data'] only for a 2xx status code; return an empty list for other status codes or missing data.",
                        "hint": "Check whether status_code is between 200 and 299, then use get('data', []).",
                        "sample_input": '{"status_code": 200, "data": [{"hostname": "R1"}]}',
                        "starter_code": "def normalize_api_devices(response):\n    # TODO: return data only for successful 2xx responses\n    return []\n",
                        "task_type": "python_function", "xp_reward": 150, "duration_minutes": 20,
                        "evaluation_config": python_evaluator("normalize_api_devices", [
                            {"name": "Returns devices from a successful response", "points": 40, "args": [{"status_code": 200, "data": [{"hostname": "R1"}, {"hostname": "R2"}]}], "expected": [{"hostname": "R1"}, {"hostname": "R2"}]},
                            {"name": "Handles a client or server error", "points": 30, "args": [{"status_code": 503, "data": [{"hostname": "R1"}]}], "expected": []},
                            {"name": "Handles a missing data field", "points": 30, "args": [{"status_code": 204}], "expected": []},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=15),
                    },
                    {
                        "slug": "netmiko-multi-device", "day_number": 2, "title": "Plan a multi-device command run",
                        "summary": "Generate a command plan for an entire device list.",
                        "lesson": "A multi-device automation job separates the device inventory from the command to run. This makes the workflow reusable: the same command can be applied to different device lists.",
                        "challenge": "Complete build_command_plan(devices, command). Return one dictionary per device with host and command keys.",
                        "hint": "Use a loop or list comprehension to create one {host, command} item for each device hostname.",
                        "sample_input": 'devices=[{"hostname":"R1"},{"hostname":"R2"}], command="show version"',
                        "starter_code": "def build_command_plan(devices, command):\n    # TODO: create a host/command record for each device\n    return []\n",
                        "task_type": "python_function", "xp_reward": 150, "duration_minutes": 20,
                        "evaluation_config": python_evaluator("build_command_plan", [
                            {"name": "Builds a command plan for multiple devices", "points": 50, "args": [[{"hostname": "R1"}, {"hostname": "R2"}], "show version"], "expected": [{"host": "R1", "command": "show version"}, {"host": "R2", "command": "show version"}]},
                            {"name": "Handles an empty device list", "points": 25, "args": [[], "show ip interface brief"], "expected": []},
                            {"name": "Uses the requested command for every device", "points": 25, "args": [[{"hostname": "SW1"}], "show vlan brief"], "expected": [{"host": "SW1", "command": "show vlan brief"}]},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=15),
                    },
                    {
                        "slug": "jinja-config-template", "day_number": 3, "title": "Prepare interface data for a template",
                        "summary": "Separate structured interface variables from generated configuration.",
                        "lesson": "Template-driven automation keeps device data separate from configuration text. A template receives a predictable set of variables and renders them into a configuration. Here, you will prepare and normalize the variable data that a Jinja2 template would consume.",
                        "challenge": "Complete build_interface_variables(interfaces). Return a list with name, description and enabled keys. enabled must be true only when status is exactly 'up'.",
                        "hint": "Build a new dictionary for every interface. Use get() for an optional description and compare status to 'up'.",
                        "sample_input": '[{"name":"Gi0/0","status":"up","description":"Uplink"}]',
                        "starter_code": "def build_interface_variables(interfaces):\n    # TODO: normalize the input for a Jinja2 template\n    return []\n",
                        "task_type": "python_function", "xp_reward": 150, "duration_minutes": 20,
                        "evaluation_config": python_evaluator("build_interface_variables", [
                            {"name": "Normalizes enabled and disabled interfaces", "points": 50, "args": [[{"name": "Gi0/0", "status": "up", "description": "Uplink"}, {"name": "Gi0/1", "status": "down"}]], "expected": [{"name": "Gi0/0", "description": "Uplink", "enabled": True}, {"name": "Gi0/1", "description": "", "enabled": False}]},
                            {"name": "Handles missing descriptions", "points": 25, "args": [[{"name": "Lo0", "status": "up"}]], "expected": [{"name": "Lo0", "description": "", "enabled": True}]},
                            {"name": "Handles no interfaces", "points": 25, "args": [[]], "expected": []},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=15),
                    },
                    {
                        "slug": "ansible-first-playbook", "day_number": 4, "title": "Write your first network Ansible playbook",
                        "summary": "Build a playbook that runs and displays a show command on routers.",
                        "lesson": "Ansible playbooks are YAML lists of plays. Network devices commonly use the network_cli connection and disable generic fact gathering. A cli_command task sends a command to the device; register stores the result so a later task can display or process it.\n\nPhase 2 validates your YAML and playbook structure. Execution against virtual routers will be added with the lab orchestrator in Phase 3.",
                        "challenge": "Write one play targeting the routers inventory group. Set gather_facts to false and connection to ansible.netcommon.network_cli. Add a named task that uses ansible.netcommon.cli_command to run 'show version' and register its result as command_output. Add a debug task that displays command_output.",
                        "hint": "The module syntax is: ansible.netcommon.cli_command: command: show version. Add register: command_output at the same indentation as the module, then use ansible.builtin.debug with var: command_output.",
                        "sample_input": "- name: Collect router version\n  hosts: routers\n  gather_facts: false\n  connection: ansible.netcommon.network_cli\n  tasks:\n    - name: Run show version\n      ansible.netcommon.cli_command:\n        command: show version\n      register: command_output\n    - name: Display version output\n      ansible.builtin.debug:\n        var: command_output\n",
                        "starter_code": "- name: Collect router information\n  hosts: routers\n  gather_facts: false\n  connection: ansible.netcommon.network_cli\n  tasks:\n    - name: Run show version\n      # TODO: use ansible.netcommon.cli_command\n      ansible.netcommon.cli_command:\n        command: show version\n      # TODO: register the result\n\n    - name: Display command output\n      # TODO: display command_output with ansible.builtin.debug\n",
                        "task_type": "ansible_playbook", "xp_reward": 200, "duration_minutes": 25,
                        "evaluation_config": ansible_evaluator("show_version", [
                            {"id": "playbook_list", "label": "Playbook is a valid YAML list", "points": 10},
                            {"id": "hosts_match", "label": "Targets the routers inventory group", "points": 10},
                            {"id": "gather_facts_disabled", "label": "Disables generic fact gathering", "points": 10},
                            {"id": "network_cli_connection", "label": "Uses the network_cli connection", "points": 10},
                            {"id": "named_tasks", "label": "Names every task", "points": 10},
                            {"id": "uses_cli_command", "label": "Uses cli_command for the network command", "points": 20},
                            {"id": "registers_output", "label": "Registers the command output", "points": 15},
                            {"id": "displays_registered_output", "label": "Displays the registered output", "points": 15},
                        ], required_hosts="routers"),
                    },
                    {
                        "slug": "ansible-idempotency", "day_number": 5, "title": "Write an idempotent configuration playbook",
                        "summary": "Use a network configuration module instead of raw CLI commands.",
                        "lesson": "Reliable configuration automation describes desired state through a network module. For Cisco IOS, ios_config can manage configuration lines and save changes only when the device changed. Avoid using shell or command to push configuration because those tasks are harder to make idempotent.\n\nThis evaluator checks YAML structure only; it does not connect to or change a router.",
                        "challenge": "Write a play targeting routers with gather_facts: false. Add a named task using cisco.ios.ios_config, provide a non-empty lines list, and set save_when: modified. Do not use command or shell modules.",
                        "hint": "Use cisco.ios.ios_config with a lines list, for example - description Managed by NetQuest, and add save_when: modified.",
                        "sample_input": "- name: Ensure interface description\n  hosts: routers\n  gather_facts: false\n  tasks:\n    - name: Configure the uplink description\n      cisco.ios.ios_config:\n        lines:\n          - description Managed by NetQuest\n        save_when: modified\n",
                        "starter_code": "- name: Configure network devices\n  hosts: routers\n  gather_facts: false\n  tasks:\n    - name: Configure the uplink description\n      cisco.ios.ios_config:\n        # TODO: add a non-empty lines list\n        # TODO: save only when modified\n",
                        "task_type": "ansible_playbook", "xp_reward": 200, "duration_minutes": 25,
                        "evaluation_config": ansible_evaluator("idempotent_ios_config", [
                            {"id": "playbook_list", "label": "Playbook is a valid YAML list", "points": 10},
                            {"id": "hosts_match", "label": "Targets the routers inventory group", "points": 10},
                            {"id": "gather_facts_disabled", "label": "Disables generic fact gathering", "points": 10},
                            {"id": "named_tasks", "label": "Names every task", "points": 10},
                            {"id": "uses_config_module", "label": "Uses an idempotent network configuration module", "points": 20},
                            {"id": "uses_lines", "label": "Provides configuration lines as a list", "points": 15},
                            {"id": "save_when_modified", "label": "Saves only when configuration is modified", "points": 15},
                            {"id": "avoids_raw_command", "label": "Avoids raw command and shell tasks", "points": 10},
                        ], required_hosts="routers"),
                    },
                ],
            },
            {
                "slug": "advanced", "title": "Advanced", "subtitle": "Engineer at scale", "level": "advanced",
                "description": "Design reliable multi-vendor automation and production-ready workflows.", "order": 3,
                "estimated_days": 14, "icon": "network",
                "missions": [
                    {
                        "slug": "multi-vendor-abstraction", "day_number": 1, "title": "Normalize multi-vendor device facts",
                        "summary": "Convert vendor-specific fact keys into a common device model.",
                        "lesson": "Multi-vendor automation becomes easier when downstream logic consumes one normalized schema. Different platforms may call the hostname, OS and management address by different keys. An adapter translates those differences into a common data model.",
                        "challenge": "Complete normalize_device_facts(facts). Return hostname, vendor, os and management_ip. Accept hostname/name, platform/os_family and management_ip/mgmt_ip input keys. Identify cisco for ios/ios-xe and juniper for junos.",
                        "hint": "Use fallback lookups with get(), then inspect the OS string to determine the vendor.",
                        "sample_input": '{"name":"SW1","os_family":"junos","mgmt_ip":"10.2.2.2"}',
                        "starter_code": "def normalize_device_facts(facts):\n    # TODO: normalize vendor-specific fact keys\n    return {\"hostname\": \"\", \"vendor\": \"unknown\", \"os\": \"\", \"management_ip\": \"\"}\n",
                        "task_type": "python_function", "xp_reward": 250, "duration_minutes": 30,
                        "evaluation_config": python_evaluator("normalize_device_facts", [
                            {"name": "Normalizes Cisco IOS-XE facts", "points": 40, "args": [{"hostname": "R1", "platform": "ios-xe", "management_ip": "10.1.1.1"}], "expected": {"hostname": "R1", "vendor": "cisco", "os": "ios-xe", "management_ip": "10.1.1.1"}},
                            {"name": "Normalizes Juniper Junos facts with alternate keys", "points": 40, "args": [{"name": "SW1", "os_family": "junos", "mgmt_ip": "10.2.2.2"}], "expected": {"hostname": "SW1", "vendor": "juniper", "os": "junos", "management_ip": "10.2.2.2"}},
                            {"name": "Uses a safe vendor default", "points": 20, "args": [{"hostname": "LAB1", "platform": "unknown-os", "management_ip": "192.0.2.1"}], "expected": {"hostname": "LAB1", "vendor": "unknown", "os": "unknown-os", "management_ip": "192.0.2.1"}},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=20),
                    },
                    {
                        "slug": "automation-ci-pipeline", "day_number": 2, "title": "Validate a network change request",
                        "summary": "Reject incomplete change requests before automation starts.",
                        "lesson": "A production automation pipeline should validate its inputs before connecting to devices. Change IDs, ticket references, target devices and requested commands provide traceability and scope. Reject incomplete requests early.",
                        "challenge": "Complete validate_change_request(request). Return a list of error messages. Require a non-empty change_id and ticket, a non-empty devices list and a non-empty commands list. Return an empty list when valid.",
                        "hint": "Create an errors list and append a message for each missing or invalid field. Return it at the end.",
                        "sample_input": '{"change_id":"CHG-1001","ticket":"INC-2001","devices":["R1"],"commands":["show version"]}',
                        "starter_code": "def validate_change_request(request):\n    errors = []\n    # TODO: validate change_id, ticket, devices and commands\n    return errors\n",
                        "task_type": "python_function", "xp_reward": 250, "duration_minutes": 30,
                        "evaluation_config": python_evaluator("validate_change_request", [
                            {"name": "Accepts a complete change request", "points": 40, "args": [{"change_id": "CHG-1001", "ticket": "INC-2001", "devices": ["R1"], "commands": ["show version"]}], "expected": []},
                            {"name": "Identifies missing ticket and empty device scope", "points": 35, "args": [{"change_id": "CHG-1002", "ticket": "", "devices": [], "commands": ["show version"]}], "expected": ["ticket is required", "devices must be a non-empty list"]},
                            {"name": "Identifies missing change ID and commands", "points": 25, "args": [{"ticket": "INC-2002", "devices": ["R2"], "commands": []}], "expected": ["change_id is required", "commands must be a non-empty list"]},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=20),
                    },
                    {
                        "slug": "policy-precheck", "day_number": 3, "title": "Build a firewall policy pre-check",
                        "summary": "Validate required rule fields and detect overly broad rules.",
                        "lesson": "Firewall policy automation should perform pre-deployment checks. A rule needs a source, destination, service and valid action. A broad any-any-any rule should be flagged for review because it can create excessive access.",
                        "challenge": "Complete validate_firewall_rule(rule). Return {valid: boolean, errors: list}. Require source, destination, service and an action of allow or deny. Reject the unrestricted any-any-any combination.",
                        "hint": "Collect missing-field errors first, validate the action, then add a separate error for any-any-any.",
                        "sample_input": '{"source":"10.0.0.0/24","destination":"10.1.0.10","service":"tcp/443","action":"allow"}',
                        "starter_code": "def validate_firewall_rule(rule):\n    errors = []\n    # TODO: check required fields and action\n    # TODO: flag unrestricted any-any-any rules\n    return {\"valid\": len(errors) == 0, \"errors\": errors}\n",
                        "task_type": "python_function", "xp_reward": 300, "duration_minutes": 35,
                        "evaluation_config": python_evaluator("validate_firewall_rule", [
                            {"name": "Accepts a specific valid allow rule", "points": 35, "args": [{"source": "10.0.0.0/24", "destination": "10.1.0.10", "service": "tcp/443", "action": "allow"}], "expected": {"valid": True, "errors": []}},
                            {"name": "Rejects the unrestricted any-any-any rule", "points": 35, "args": [{"source": "any", "destination": "any", "service": "any", "action": "allow"}], "expected": {"valid": False, "errors": ["unrestricted any-any-any rule requires review"]}},
                            {"name": "Rejects an unsupported action", "points": 30, "args": [{"source": "10.0.0.1", "destination": "10.0.0.2", "service": "tcp/22", "action": "permit"}], "expected": {"valid": False, "errors": ["action must be allow or deny"]}},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=20),
                    },
                    {
                        "slug": "capstone-network-automation", "day_number": 4, "title": "Capstone: build a change plan",
                        "summary": "Create a device-by-device execution plan from desired configuration.",
                        "lesson": "A larger automation workflow separates intent from execution. A change plan makes the target devices and intended configuration explicit before a later runner applies and verifies the change. Good plans are deterministic and easy to review.",
                        "challenge": "Complete build_change_plan(devices, desired_config). Return one item per device with hostname and a copy of the desired_config lines list under commands.",
                        "hint": "Build a new list of dictionaries; do not return the input devices list unchanged.",
                        "sample_input": 'devices=[{"hostname":"R1"},{"hostname":"R2"}], desired_config=["interface loopback10","description Managed"]',
                        "starter_code": "def build_change_plan(devices, desired_config):\n    # TODO: create a deterministic device-by-device plan\n    return []\n",
                        "task_type": "python_function", "xp_reward": 500, "duration_minutes": 45,
                        "evaluation_config": python_evaluator("build_change_plan", [
                            {"name": "Creates a plan for multiple devices", "points": 50, "args": [[{"hostname": "R1"}, {"hostname": "R2"}], ["interface loopback10", "description Managed"]], "expected": [{"hostname": "R1", "commands": ["interface loopback10", "description Managed"]}, {"hostname": "R2", "commands": ["interface loopback10", "description Managed"]}]},
                            {"name": "Handles an empty target list", "points": 25, "args": [[], ["show version"]], "expected": []},
                            {"name": "Returns a plan with an empty desired state", "points": 25, "args": [[{"hostname": "EDGE1"}], []], "expected": [{"hostname": "EDGE1", "commands": []}]},
                        ], skill_slug="network-automation", skill_title="Network automation", skill_gain=25),
                    },
                ],
            },
        ]

        for spec in track_specs:
            mission_specs = spec.pop("missions")
            track, _ = Track.objects.update_or_create(slug=spec["slug"], defaults=spec)
            for mission_spec in mission_specs:
                Mission.objects.update_or_create(
                    slug=mission_spec["slug"],
                    defaults={"track": track, **mission_spec},
                )

        total = Mission.objects.count()
        active = Mission.objects.exclude(evaluation_config={}).count()
        self.stdout.write(self.style.SUCCESS(f"NetQuest curriculum ready: {total} missions, {active} with evaluators."))
