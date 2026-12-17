import CollapsibleComponent from "./collapsible_component.js";
import { notify } from "./page_functions.js";
import swal from "sweetalert2";

function conditionsUseCycles(conditions) {
    return (conditions ?? []).some(condition => Array.isArray(condition[1])
        ? conditionsUseCycles(condition[1])
        : condition[0] === "Cycle");
}

class CyclesCollapsible extends CollapsibleComponent {

    collapsible_name = "CyclesCollapsible"

    deleting = -1;
    reordering = false;

    draggableRef = "cycle-categories-sortable";

    format = "";
    cycles = [];

    inboundProperties = {
        "format": "static_data.cycles.format",
        "cycles": "static_data.cycles.data",
    }

    outboundProperties = {
        "format": "static_data.cycles.format",
        "cycles": "static_data.cycles.data",
    }

    addCycle(){
        if(!this.format){
            this.format = "Cycle {{1}}";
        }
        this.cycles.push({
            "length": 1,
            "offset": 0,
            "names": ["Name 1"]
        });
        this.deleting = -1;
    }

    removeCycle(index){
        this.cycles.splice(index, 1);
        this.deleting = -1;
        this.warnAboutCycleConditions();
    }

    reorderSortable(start, end) {
        const elem = this.cycles.splice(start, 1)[0];
        this.cycles.splice(end, 0, elem);
        this.warnAboutCycleConditions();
    }

    // Event "Cycle" conditions refer to cycles by position, and aren't updated
    // when cycles move.
    warnAboutCycleConditions() {
        const events = this.$store.calendar.events ?? [];

        if (events.some(event => conditionsUseCycles(event.data?.conditions))) {
            notify("Some events use cycle conditions, which refer to cycles by their position. Check that they still point at the right cycle.", "warning");
        }
    }

    setNumberOfCycleNames(cycle, newNameCount) {
        const nameCount = cycle.names.length;
        if(newNameCount > nameCount){
            let newNames = [...Array(newNameCount - nameCount).keys()]
                .map(i => `Name ${nameCount+i+1}`);
            cycle.names = cycle.names.concat(newNames);
        }else if(newNameCount < nameCount){
            cycle.names = cycle.names.slice(0, newNameCount);
        }
    }

    openCycleNameModal(cycle) {

        swal.fire({
            title: "Cycle Names",
            text: "Each line entered below creates one name in the cycle list.",
            input: "textarea",
            inputValue: cycle.names.join('\n'),
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Okay',
            icon: "info"
        }).then((result) => {

            if (result.dismiss) return;

            if (result.value === "") {
                swal.fire({
                    title: "Error",
                    text: "You didn't enter any values!",
                    icon: "warning"
                });
            }

            cycle.names = result.value.split('\n').filter(Boolean);

        });
    }

}

export default () => new CyclesCollapsible();
