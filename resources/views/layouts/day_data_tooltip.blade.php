<div id='day_data_tooltip_box'
    x-data="DayDataPanel"
    x-show="open"
    x-cloak
    @day-data-open.window="show"
    @click.outside="close($event)"
    @keydown.escape.window="open && close()"
    :style="`left: ${x}px; top: ${y}px;`"
    role="dialog"
    aria-label="Day data">
	<h4 class='font-bold text-center'>Day data:</h4>
	<table>
		<template x-for="row in rows" :key="row.label">
			<tr>
				<td class='font-bold align-top' x-text="row.label"></td>
				<td>
					<template x-for="line in row.lines">
						<div x-text="line"></div>
					</template>
				</td>
			</tr>
		</template>
	</table>
</div>
